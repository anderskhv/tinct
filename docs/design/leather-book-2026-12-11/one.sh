#!/bin/bash
# usage: one.sh <id>; reads jobs.json in the current folder
id=$1; [ -f materials/$id.jpg ] && exit 0
python3 -c "
import json,sys; j=[x for x in json.load(open('jobs.json')) if x['id']=='$id'][0]
json.dump({'model':'grok-imagine-image-2.0','prompt':j['prompt'],'n':1,'response_format':'b64_json','aspect_ratio':'16:9','resolution':'2k'},open('req-$id.json','w'))"
for t in 1 2 3; do
  code=$(curl -sS --max-time 200 https://api.x.ai/v1/images/generations -H "Authorization: Bearer $XAI_API_KEY" -H 'Content-Type: application/json' --data @req-$id.json -o resp-$id.json -w "%{http_code}")
  if [ "$code" = 200 ] && python3 -c "
import json,base64; d=json.load(open('resp-$id.json')); open('materials/$id.jpg','wb').write(base64.b64decode(d['data'][0]['b64_json']))" 2>/dev/null; then echo "ok $id"; rm -f resp-$id.json req-$id.json; exit 0; fi
  echo "fail $id $t $code"; sleep 10
done
