package app.tinct.reader;

import android.content.Context;
import android.webkit.WebResourceResponse;
import android.util.AtomicFile;
import java.io.*;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import org.json.JSONArray;
import org.json.JSONObject;

/** Public book files only. Reader places, annotations and accounts are never stored here. */
final class NativeBooksStore {
    interface Progress { void update(long bytes, long total); }
    private static NativeBooksStore instance;
    static synchronized NativeBooksStore get(Context context) {
        if (instance == null) instance = new NativeBooksStore(context.getApplicationContext());
        return instance;
    }
    private final Context context;
    private final File root;
    private final File remoteCache;
    private final Map<String, File> activeFiles = new ConcurrentHashMap<>();
    /**
     * A download's files as each one passes its hash, served before the whole book is activated (round 8, Anders on
     * 1.12c: a new chapter "took a very long time" while the book downloaded, each one read again from tinct.app).
     * The same verified bytes the pack activates; the reader's text is never mixed with another revision's.
     */
    private final Map<String, File> stagedFiles = new ConcurrentHashMap<>();
    private final Map<String, JSONObject> pinned = new ConcurrentHashMap<>();
    private volatile JSONObject index;
    private volatile String origin = "https://tinct.app";
    private volatile boolean cancelled;
    private final Set<String> bundled = new HashSet<>();

    private NativeBooksStore(Context context) {
        this.context = context;
        root = new File(context.getNoBackupFilesDir(), "native-books");
        root.mkdirs();
        // Library images and book pictures read from tinct.app (keptRemote); public files only, never reader data.
        remoteCache = new File(context.getNoBackupFilesDir(), "remote-cache");
        remoteCache.mkdirs();
        File[] unfinished = remoteCache.listFiles((dir, name) -> name.endsWith(".partial"));
        if (unfinished != null) for (File file : unfinished) file.delete();
        try {
            index = readJsonAsset("public/native-books/index.json");
            JSONObject config = readJsonAsset("public/native-books/bundled.json");
            JSONArray ids = config.getJSONArray("books");
            for (int i = 0; i < ids.length(); i++) { String id = ids.getString(i); bundled.add(id); pinned.put(id, entry(id)); }
            File cached = new File(root, "index.json");
            if (cached.exists()) {
                try { index = readJson(cached); } catch (Exception damagedIndex) { android.util.Log.w("TinctBooks", "Using the bundled public catalogue"); }
            }
            File[] entries = root.listFiles();
            if (entries != null) for (File dir : entries) {
                if (!dir.isDirectory() || !dir.getName().matches("[a-z0-9][a-z0-9-]{0,79}")) continue;
                File pointer = new File(dir, "active.json");
                if (!pointer.exists()) continue;
                try {
                JSONObject entry = readJson(pointer);
                String revision = entry.getString("revision");
                if (!revision.matches("[a-f0-9]{64}")) continue;
                File pack = new File(dir, revision);
                JSONObject manifest = readJson(new File(pack, "manifest.json"));
                validate(manifest, dir.getName());
                activate(entry, manifest, pack);
                } catch (Exception damaged) { android.util.Log.w("TinctBooks", "A public book download needs repair"); }
            }
        } catch (Exception error) {
            // A damaged public download never clears saved reader data or other packs.
            android.util.Log.w("TinctBooks", "Could not restore all public book downloads", error);
        }
    }
    void cancel() { cancelled = true; }
    void testOrigin(String value) { if (BuildConfig.DEBUG) origin = value; }
    private JSONObject readJsonAsset(String path) throws Exception {
        try (InputStream stream = context.getAssets().open(path)) {
            return new JSONObject(new String(readBytes(stream), StandardCharsets.UTF_8));
        }
    }
    private static JSONObject readJson(File file) throws Exception {
        return new JSONObject(new String(new AtomicFile(file).readFully(), StandardCharsets.UTF_8));
    }
    private static byte[] readBytes(InputStream stream) throws IOException {
        ByteArrayOutputStream result = new ByteArrayOutputStream(); byte[] buffer = new byte[32768]; int count;
        while ((count = stream.read(buffer)) != -1) result.write(buffer, 0, count);
        return result.toByteArray();
    }
    private static byte[] fileBytes(File file) throws IOException {
        try (InputStream stream = new FileInputStream(file)) { return readBytes(stream); }
    }
    private static void atomicJson(File file, JSONObject value) throws Exception {
        AtomicFile target = new AtomicFile(file); FileOutputStream stream = null;
        try {
            stream = target.startWrite(); stream.write(value.toString().getBytes(StandardCharsets.UTF_8));
            target.finishWrite(stream);
        } catch (Exception error) { if (stream != null) target.failWrite(stream); throw error; }
    }
    private JSONObject entry(String id) throws Exception {
        if (index == null) throw new IOException("Missing catalogue");
        JSONArray entries = index.getJSONArray("books");
        for (int i = 0; i < entries.length(); i++) {
            JSONObject entry = entries.getJSONObject(i);
            if (id.equals(entry.getString("id"))) return entry;
        }
        throw new IOException("Book is not published");
    }
    private static Set<String> editionKeys(JSONObject entry) throws Exception {
        Set<String> result = new HashSet<>();
        JSONArray editions = entry.getJSONObject("book").getJSONArray("editions");
        for (int i = 0; i < editions.length(); i++) result.add(editions.getJSONObject(i).getString("key"));
        return result;
    }
    /** Add supported new edition identities, never replace already downloaded text. */
    private static JSONObject extendEntry(JSONObject installed, JSONObject published) throws Exception {
        JSONObject result = new JSONObject(installed.toString());
        for (String field : new String[]{"book", "view"}) {
            JSONArray target = result.getJSONObject(field).getJSONArray("editions");
            JSONArray source = published.getJSONObject(field).getJSONArray("editions");
            Set<String> existing = new HashSet<>();
            for (int i = 0; i < target.length(); i++) existing.add(target.getJSONObject(i).getString("key"));
            for (int i = 0; i < source.length(); i++) if (existing.add(source.getJSONObject(i).getString("key"))) target.put(source.getJSONObject(i));
        }
        Set<String> shards = new LinkedHashSet<>();
        for (JSONObject entry : new JSONObject[]{installed, published}) {
            JSONArray values = entry.optJSONArray("shardedEditions");
            if (values != null) for (int i = 0; i < values.length(); i++) shards.add(values.getString(i));
        }
        result.put("shardedEditions", new JSONArray(shards));
        result.put("bytes", published.getLong("bytes"));
        return result;
    }
    private byte[] installedBytes(String path) throws Exception {
        File saved = activeFiles.get(path);
        if (saved != null) return fileBytes(saved);
        try (InputStream stream = context.getAssets().open("public" + path)) { return readBytes(stream); }
    }
    private JSONObject installedManifest(String id, JSONObject installed) throws Exception {
        File file = new File(new File(new File(root, id), installed.getString("revision")), "manifest.json");
        return file.exists() ? readJson(file) : readJsonAsset("public" + installed.getString("manifest"));
    }
    synchronized JSONObject snapshot() throws Exception {
        if (index == null) throw new IOException("Missing catalogue");
        JSONObject copy = new JSONObject(index.toString());
        JSONArray entries = copy.getJSONArray("books");
        JSONArray views = copy.getJSONObject("catalogue").getJSONArray("books");
        JSONArray ready = new JSONArray();
        JSONObject readyEditions = new JSONObject();
        for (int i = 0; i < entries.length(); i++) {
            JSONObject entry = entries.getJSONObject(i);
            String id = entry.getString("id");
            JSONObject installed = pinned.get(id);
            if (installed != null) {
                JSONObject available = extendEntry(installed, entry);
                entries.put(i, available);
                readyEditions.put(id, new JSONArray(editionKeys(installed)));
                for (int n = 0; n < views.length(); n++) if (id.equals(views.getJSONObject(n).getString("id"))) views.put(n, available.getJSONObject("view"));
            }
            if (installed != null || bundled.contains(id)) ready.put(id);
        }
        // A temporarily withdrawn book can remain readable in its installed form.
        for (Map.Entry<String, JSONObject> saved : pinned.entrySet()) {
            boolean found = false;
            for (int i = 0; i < entries.length(); i++) if (saved.getKey().equals(entries.getJSONObject(i).getString("id"))) found = true;
            if (!found) {
                JSONObject entry = new JSONObject(saved.getValue().toString());
                entry.getJSONObject("view").put("discoveryAvailable", false);
                entries.put(entry); views.put(entry.getJSONObject("view")); ready.put(saved.getKey());
                readyEditions.put(saved.getKey(), new JSONArray(editionKeys(entry)));
            }
        }
        copy.put("ready", ready); copy.put("readyEditions", readyEditions);
        return copy;
    }
    JSONObject refresh() throws Exception {
        cancelled = false;
        byte[] data = request("/native-books/index.json", 8 * 1024 * 1024);
        JSONObject next = new JSONObject(new String(data, StandardCharsets.UTF_8));
        if (next.getInt("schema") != 1 || next.getJSONArray("books").length() > 2000) throw new IOException("Unsupported catalogue");
        JSONArray entries = next.getJSONArray("books");
        Set<String> ids = new HashSet<>();
        for (int i = 0; i < entries.length(); i++) {
            JSONObject entry = entries.getJSONObject(i);
            String id = entry.getString("id"), revision = entry.getString("revision");
            if (!id.matches("[a-z0-9][a-z0-9-]{0,79}") || !ids.add(id) || !revision.matches("[a-f0-9]{64}")
                || !entry.getString("manifest").equals("/native-books/" + id + "-" + revision + ".json")) throw new IOException("Invalid catalogue entry");
        }
        atomicJson(new File(root, "index.json"), next);
        index = next;
        return snapshot();
    }
    void download(String id, Progress progress) throws Exception {
        if (!id.matches("[a-z0-9][a-z0-9-]{0,79}")) throw new IOException("Invalid book");
        JSONObject installed = pinned.get(id);
        JSONObject entry = entry(id);
        Set<String> additions = editionKeys(entry);
        if (installed != null) additions.removeAll(editionKeys(installed));
        if (installed != null && additions.isEmpty()) return;
        cancelled = false;
        String revision = entry.getString("revision");
        byte[] data = request(entry.getString("manifest"), 4 * 1024 * 1024);
        if (!sha256(data).equals(revision)) throw new IOException("Publication changed; refresh the library");
        JSONObject manifest = new JSONObject(new String(data, StandardCharsets.UTF_8));
        validate(manifest, id);
        Set<String> preservedPaths = new HashSet<>();
        if (installed != null) {
            JSONObject previous = installedManifest(id, installed);
            JSONArray previousFiles = previous.getJSONArray("files"), incomingFiles = manifest.getJSONArray("files"), combined = new JSONArray();
            for (int i = 0; i < previousFiles.length(); i++) {
                JSONObject file = previousFiles.getJSONObject(i); String path = file.getString("path");
                // Bundled whole editions may replace byte-identical chapter copies.
                // Preserve only the actual installed files; the loader retains its
                // compacted-edition declaration across the addition.
                byte[] saved;
                try { saved = installedBytes(path); } catch (FileNotFoundException absentCompactedCopy) {
                    if (bundled.contains(id) && path.startsWith("/data/editions-chapters/" + id + "-")) continue;
                    throw absentCompactedCopy;
                }
                if (saved.length != file.getLong("bytes") || !sha256(saved).equals(file.getString("sha256"))) throw new IOException("An installed book needs repair");
                combined.put(file); preservedPaths.add(path);
            }
            for (int i = 0; i < incomingFiles.length(); i++) {
                JSONObject file = incomingFiles.getJSONObject(i); String path = file.getString("path");
                for (String key : additions) if (path.equals("/data/editions/" + id + "-" + key + ".json") || path.startsWith("/data/editions-chapters/" + id + "-" + key + "/")) {
                    if (!preservedPaths.contains(path)) combined.put(file);
                    break;
                }
            }
            entry = extendEntry(installed, entry);
            manifest = new JSONObject().put("schema", 1).put("book", entry.getJSONObject("book")).put("view", entry.getJSONObject("view")).put("files", combined);
            validate(manifest, id);
            revision = sha256(manifest.toString().getBytes(StandardCharsets.UTF_8));
            entry.put("revision", revision);
        }
        File dir = new File(root, id);
        dir.mkdirs();
        File staging = new File(dir, revision + ".partial");
        staging.mkdirs();
        JSONArray files = manifest.getJSONArray("files");
        long total = 0, done = 0;
        for (int i = 0; i < files.length(); i++) total += files.getJSONObject(i).getLong("bytes");
        progress.update(done, total);
        Set<String> staged = new HashSet<>();
        try {
            for (int i = 0; i < files.length(); i++) {
                if (cancelled) throw new IOException("Download cancelled");
                JSONObject item = files.getJSONObject(i);
                String path = item.getString("path");
                File target = new File(staging, path.substring(1));
                long expected = item.getLong("bytes");
                // A retry can reuse a verified file from an interrupted download.
                if (!target.isFile() || target.length() != expected || !sha256(fileBytes(target)).equals(item.getString("sha256"))) {
                    byte[] body = preservedPaths.contains(path) ? installedBytes(path) : request(path, (int) expected);
                    if (body.length != expected || !sha256(body).equals(item.getString("sha256"))) throw new IOException("Publication changed; no files were activated");
                    target.getParentFile().mkdirs();
                    try (FileOutputStream stream = new FileOutputStream(target)) { stream.write(body); stream.getFD().sync(); }
                }
                // Verified: readable now, unless an installed copy already serves this path.
                if (!activeFiles.containsKey(path)) { stagedFiles.put(path, target); staged.add(path); }
                done += expected;
                progress.update(done, total);
            }
            atomicJson(new File(staging, "manifest.json"), manifest);
            File pack = new File(dir, revision);
            if (!pack.exists() && !staging.renameTo(pack)) throw new IOException("Could not finish download");
            // The single pointer becomes visible only after every hash passed.
            atomicJson(new File(dir, "active.json"), entry);
            activate(entry, manifest, pack);
        } finally {
            for (String path : staged) stagedFiles.remove(path);
        }
    }
    private void activate(JSONObject entry, JSONObject manifest, File dir) throws Exception {
        JSONArray files = manifest.getJSONArray("files");
        for (int i = 0; i < files.length(); i++) {
            JSONObject item = files.getJSONObject(i);
            File file = new File(dir, item.getString("path").substring(1));
            if (!file.isFile() || file.length() != item.getLong("bytes")) throw new IOException("Incomplete saved download");
        }
        for (int i = 0; i < files.length(); i++) {
            String path = files.getJSONObject(i).getString("path");
            activeFiles.put(path, new File(dir, path.substring(1)));
        }
        pinned.put(entry.getString("id"), entry);
    }
    private static void validate(JSONObject manifest, String id) throws Exception {
        if (manifest.getInt("schema") != 1 || !id.equals(manifest.getJSONObject("book").getString("id"))
            || !id.equals(manifest.getJSONObject("view").getString("id"))) throw new IOException("Unsupported book pack");
        JSONArray files = manifest.getJSONArray("files");
        if (files.length() == 0 || files.length() > 10000) throw new IOException("Invalid pack size");
        Set<String> paths = new HashSet<>(); long bytes = 0;
        for (int i = 0; i < files.length(); i++) {
            JSONObject file = files.getJSONObject(i);
            String path = file.getString("path");
            boolean scoped = path.startsWith("/data/editions/" + id + "-")
                || path.startsWith("/data/editions-chapters/" + id + "-")
                || path.equals("/data/characters/" + id + ".v1.json")
                || path.equals("/data/onboarding/" + id + ".json")
                || path.equals("/covers/v2/" + id + ".webp")
                || path.equals("/lab/prefaces/" + id + ".json");
            long size = file.getLong("bytes");
            if (!scoped || !path.matches("/[a-zA-Z0-9/_.-]+") || path.contains("..") || !paths.add(path)
                || !file.getString("sha256").matches("[a-f0-9]{64}") || size < 0 || size > 32 * 1024 * 1024) throw new IOException("Invalid pack file");
            bytes += size;
        }
        if (bytes > 200L * 1024 * 1024) throw new IOException("Pack exceeds supported size");
    }
    private byte[] request(String path, int maximum) throws Exception {
        if (!path.startsWith("/") || path.contains("..") || path.contains("?") || path.contains("#")) throw new IOException("Invalid asset path");
        HttpURLConnection connection = (HttpURLConnection) new URL(origin + path).openConnection();
        connection.setInstanceFollowRedirects(false);
        connection.setConnectTimeout(12000); connection.setReadTimeout(30000);
        connection.setRequestProperty("Accept-Encoding", "gzip");
        try {
            if (connection.getResponseCode() != 200) throw new IOException("Download returned " + connection.getResponseCode());
            InputStream raw = connection.getInputStream();
            try (InputStream stream = "gzip".equals(connection.getContentEncoding()) ? new java.util.zip.GZIPInputStream(raw) : raw;
                 ByteArrayOutputStream result = new ByteArrayOutputStream()) {
                byte[] buffer = new byte[32768]; int count;
                while ((count = stream.read(buffer)) != -1) {
                    if (cancelled) throw new IOException("Download cancelled");
                    if ((long) result.size() + count > maximum) throw new IOException("Download exceeds its manifest");
                    result.write(buffer, 0, count);
                }
                return result.toByteArray();
            }
        } finally { connection.disconnect(); }
    }
    private static String sha256(byte[] data) throws Exception {
        StringBuilder hex = new StringBuilder();
        for (byte value : MessageDigest.getInstance("SHA-256").digest(data)) hex.append(String.format(java.util.Locale.ROOT, "%02x", value & 255));
        return hex.toString();
    }
    /**
     * URL prefixes of public files the app reads from tinct.app when they are not bundled (the APK leaves most
     * books' files and library images out: scripts/android/native-assets.mjs, NATIVE_REMOTE_PREFIXES).
     */
    static final String[] REMOTE_PREFIXES = { "/data/", "/covers/", "/lab/prefaces/", "/lab/library_2/assets/" };
    /** Of those, the images kept in remote-cache/ after first view, so they show offline (NATIVE_CACHED_PREFIXES). */
    static final String[] CACHED_PREFIXES = { "/covers/", "/data/figures/", "/lab/library_2/assets/" };
    /** Never fetched: the desktop library films (NATIVE_REMOTE_EXCLUDED); the painting stays in their place. */
    static final String[] REMOTE_EXCLUDED = { "/lab/library_2/assets/scenes/" };
    /** remote-cache/ keeps at most this much; the oldest kept files go first. */
    static final long REMOTE_CACHE_LIMIT = 100L * 1024 * 1024;
    private static final int REMOTE_CACHE_FILE_LIMIT = 16 * 1024 * 1024;
    /** A kept image is read again from tinct.app after this long when online; offline it is used however old. */
    private static final long REMOTE_CACHE_FRESH_MS = 30L * 24 * 60 * 60 * 1000;
    private final Object remoteCacheLock = new Object();

    /** A public path remote() may read: one of REMOTE_PREFIXES, never one that could leave it or carry a query. */
    static boolean servesRemotely(String path) {
        if (path == null || !path.startsWith("/") || path.contains("..") || path.contains("//") || path.contains("?")
            || path.contains("#") || path.contains("\\")) return false;
        for (String prefix : REMOTE_EXCLUDED) if (path.startsWith(prefix)) return false;
        for (String prefix : REMOTE_PREFIXES) if (path.startsWith(prefix)) return true;
        return false;
    }
    private static boolean keptRemotely(String path) {
        for (String prefix : CACHED_PREFIXES) if (path.startsWith(prefix)) return true;
        return false;
    }
    private static String mimeType(String path) {
        return path.endsWith(".webp") ? "image/webp" : path.endsWith(".jpg") || path.endsWith(".jpeg") ? "image/jpeg"
            : path.endsWith(".png") ? "image/png" : path.endsWith(".txt") ? "text/plain" : "application/json";
    }
    /**
     * The path as tinct.app expects it: each character outside A-Z a-z 0-9 - . _ ~ / percent-encoded (UTF-8). A request's
     * path arrives decoded, and tinct.app answers a raw "@" (every "@2x" cover) with a 307 to its "%40" form.
     */
    static String urlPath(String path) {
        StringBuilder out = new StringBuilder(path.length() + 8);
        for (byte b : path.getBytes(StandardCharsets.UTF_8)) {
            char c = (char) (b & 0xff);
            if ((c >= 'A' && c <= 'Z') || (c >= 'a' && c <= 'z') || (c >= '0' && c <= '9') || c == '-' || c == '.' || c == '_' || c == '~' || c == '/') out.append(c);
            else out.append('%').append(Character.toUpperCase(Character.forDigit((b >> 4) & 0xf, 16))).append(Character.toUpperCase(Character.forDigit(b & 0xf, 16)));
        }
        return out.toString();
    }
    /**
     * A status WebResourceResponse accepts. It throws on 3xx (and outside 100-599), and that exception, raised on the
     * WebView's IO thread, is re-thrown on the UI thread and closes the app (1.4 to 1.11 on a Boox: "@2x" covers).
     * Redirects are never followed here, so any other status becomes 502.
     */
    static int servableStatus(int status) {
        return status >= 100 && status <= 599 && (status < 300 || status > 399) ? status : 502;
    }
    private static WebResourceResponse respond(String mime, int status, String reason, InputStream body, long length) {
        Map<String, String> headers = new HashMap<>();
        headers.put("Cache-Control", "no-cache");
        if (length >= 0) headers.put("Content-Length", String.valueOf(length));
        return new WebResourceResponse(mime, mime.startsWith("image/") ? null : "UTF-8", status, reason, headers, body);
    }

    /**
     * A public file that is neither downloaded nor bundled, read from tinct.app (for a book, the same files a download
     * fetches), so a book opens at once while it downloads in the background. Library images and a book's pictures are
     * kept in remote-cache/ (keptRemote). Null when it is bundled (the app's own assets serve it) or the network fails
     * with nothing kept; never for a path outside REMOTE_PREFIXES.
     */
    WebResourceResponse remote(String path) {
        if (!servesRemotely(path)) return null;
        try (InputStream bundledFile = context.getAssets().open("public" + path)) { return null; } catch (IOException notBundled) { /* read it from tinct.app */ }
        String mime = mimeType(path);
        if (keptRemotely(path)) return keptRemote(path, mime);
        HttpURLConnection connection = null;
        try {
            connection = (HttpURLConnection) new URL(origin + urlPath(path)).openConnection();
            connection.setInstanceFollowRedirects(false);
            connection.setConnectTimeout(12000); connection.setReadTimeout(30000);
            int status = connection.getResponseCode();
            Map<String, String> headers = new HashMap<>();
            headers.put("Cache-Control", "no-cache");
            if (status != 200) { connection.disconnect(); return new WebResourceResponse(mime, null, servableStatus(status), "Not available", headers, new ByteArrayInputStream(new byte[0])); }
            final HttpURLConnection open = connection;
            InputStream body = new FilterInputStream(connection.getInputStream()) {
                @Override public void close() throws IOException { try { super.close(); } finally { open.disconnect(); } }
            };
            return new WebResourceResponse(mime, mime.startsWith("image/") ? null : "UTF-8", 200, "OK", headers, body);
        } catch (IOException offline) {
            if (connection != null) connection.disconnect();
            return null;
        }
    }

    /**
     * A library image or book picture: the kept copy while fresh; else tinct.app's, kept (atomically) for next time;
     * else, offline or when tinct.app cannot answer, the kept copy however old. Null offline with nothing kept: the
     * page shows the paper cover or its placeholder, as for any image that fails.
     */
    private WebResourceResponse keptRemote(String path, String mime) {
        // Named by the path's hash, so no request can name a file of its own choosing.
        String name = path.substring(path.lastIndexOf('/') + 1);
        String extension = name.matches(".*\\.[a-z0-9]{1,5}") ? name.substring(name.lastIndexOf('.')) : "";
        File kept;
        try {
            kept = new File(remoteCache, sha256(path.getBytes(StandardCharsets.UTF_8)) + extension);
        } catch (Exception unavailable) { return null; }
        if (kept.isFile() && System.currentTimeMillis() - kept.lastModified() < REMOTE_CACHE_FRESH_MS) {
            WebResourceResponse fresh = keptResponse(kept, mime);
            if (fresh != null) return fresh;
        }
        HttpURLConnection connection = null;
        try {
            connection = (HttpURLConnection) new URL(origin + urlPath(path)).openConnection();
            connection.setInstanceFollowRedirects(false);
            connection.setConnectTimeout(12000); connection.setReadTimeout(30000);
            int status = connection.getResponseCode();
            if (status != 200) {
                WebResourceResponse old = keptResponse(kept, mime);
                return old != null ? old : respond(mime, servableStatus(status), "Not available", new ByteArrayInputStream(new byte[0]), 0);
            }
            byte[] body;
            try (InputStream stream = connection.getInputStream(); ByteArrayOutputStream result = new ByteArrayOutputStream()) {
                byte[] buffer = new byte[32768]; int count;
                while ((count = stream.read(buffer)) != -1) {
                    if ((long) result.size() + count > REMOTE_CACHE_FILE_LIMIT) throw new IOException("Image too large to keep");
                    result.write(buffer, 0, count);
                }
                body = result.toByteArray();
            }
            keep(kept, body);
            return respond(mime, 200, "OK", new ByteArrayInputStream(body), body.length);
        } catch (IOException offline) {
            return keptResponse(kept, mime);
        } finally {
            if (connection != null) connection.disconnect();
        }
    }
    private static WebResourceResponse keptResponse(File kept, String mime) {
        try {
            return respond(mime, 200, "OK", new FileInputStream(kept), kept.length());
        } catch (IOException missing) { return null; }
    }
    /** Written whole to a temporary file, then renamed into place: a reader never sees half an image. */
    private void keep(File target, byte[] body) {
        File partial = null;
        try {
            remoteCache.mkdirs();
            partial = File.createTempFile(target.getName(), ".partial", remoteCache);
            try (FileOutputStream stream = new FileOutputStream(partial)) { stream.write(body); stream.getFD().sync(); }
            if (!partial.renameTo(target)) throw new IOException("Could not keep an image");
            partial = null;
            trimRemoteCache();
        } catch (IOException error) {
            android.util.Log.w("TinctBooks", "Could not keep a library image for offline use");
        } finally {
            if (partial != null) partial.delete();
        }
    }
    /** Holds remote-cache/ to REMOTE_CACHE_LIMIT, removing the oldest kept files first. */
    private void trimRemoteCache() {
        synchronized (remoteCacheLock) {
            File[] files = remoteCache.listFiles();
            if (files == null) return;
            List<File> kept = new ArrayList<>();
            final Map<File, Long> written = new HashMap<>();
            long total = 0;
            for (File file : files) {
                if (!file.isFile() || file.getName().endsWith(".partial")) continue;
                kept.add(file); written.put(file, file.lastModified()); total += file.length();
            }
            if (total <= REMOTE_CACHE_LIMIT) return;
            Collections.sort(kept, (a, b) -> Long.compare(written.get(a), written.get(b)));
            for (File file : kept) {
                if (total <= REMOTE_CACHE_LIMIT) break;
                long size = file.length();
                if (file.delete()) total -= size;
            }
        }
    }

    /** The installed copy of a path, else a verified file of the download in progress; null when neither exists. */
    static File servedFile(Map<String, File> active, Map<String, File> staged, String path) {
        File file = active.get(path);
        if (file != null) return file;
        file = staged.get(path);
        return file != null && file.isFile() ? file : null;
    }
    WebResourceResponse asset(String path) {
        File file = servedFile(activeFiles, stagedFiles, path);
        if (file == null) return null;
        try {
            String mime = path.endsWith(".webp") ? "image/webp" : "application/json";
            Map<String, String> headers = new HashMap<>();
            headers.put("Cache-Control", "no-cache"); headers.put("Content-Length", String.valueOf(file.length()));
            return new WebResourceResponse(mime, path.endsWith(".json") ? "UTF-8" : null, 200, "OK", headers, new FileInputStream(file));
        } catch (IOException error) { return null; }
    }
}
