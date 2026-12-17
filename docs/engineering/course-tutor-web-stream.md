# Web tutor playback

The Cloudflare tutor under `aitalk_cf/course-tutor-agent` is outside the web Git repository. The adjacent patch records its source changes and both streaming tests. The working copy already includes the patch. The original index.ts for version `ea184e7b-2b55-42a9-9853-7106e10b49ca` has local SHA-256 `0dd2877fab2a3fa92d207a8b26b6523f04b37c90d22d016bb154a5e289ca4345`.

To restore the changes on a copy of the original Worker, run these commands in its directory.

```sh
git apply --check ../../aitalk-web/docs/engineering/course-tutor-web-stream.patch
git apply ../../aitalk-web/docs/engineering/course-tutor-web-stream.patch
npm run check
npm test
```

Deploy the tutor first. The health endpoint advertises `web_stream: 1`. Only explicit `Accept: application/x-ndjson` requests use the new model stream. Existing app clients keep the JSON response. The web server also accepts the old JSON response if the tutor rolls back.

The browser requests protocol 2 with `X-Aitalk-Turn`. Protocol 1 continues to receive the transcript and final result. Version 2 adds at most one complete dialogue line in between. A line can trigger playback, never progress or grading. Only the validated final response may commit a lesson. The client suppresses duplicate playback even after manual stop. Avoid logging transcript or audio data when measuring the time between events.
