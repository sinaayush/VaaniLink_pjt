# VaaniLink — AWS Deployment Guide (Manual, Click-by-Click)




## What you are going to build

```
        YOU / YOUR TEAM
              |
              v
   ┌──────────────────────┐        the website files
   │  CloudFront + S3     │  <──   (React build in a bucket)
   │  (fast + HTTPS)      │
   └──────────┬───────────┘
              |  "save this task"
              v
   ┌──────────────────────┐
   │  API Gateway         │  the front door (routes requests)
   └──────────┬───────────┘
              |
              v
   ┌──────────────────────┐
   │  Lambda (FastAPI)    │  the kitchen (your Python backend)
   └──────────┬───────────┘
              |
              v
   ┌──────────────────────┐
   │  DynamoDB            │  the pantry (saved tasks + members)
   └──────────────────────┘
```

Five AWS services, each doing one simple job. That's the whole architecture.

---

## Before you start

Make sure you have all five items ready. If any is missing, set it up first.

| # | Item | Why you need it | Link |
|---|------|-----------------|------|
| 1 | **AWS account** | To host everything | https://aws.amazon.com/ |
| 2 | **Groq API key** | Speech-to-text + the AI | https://console.groq.com/keys |
| 3 | **Node.js 18+** | Builds the website | https://nodejs.org/ |
| 4 | **Python 3.11** | Packages the backend | https://www.python.org/downloads/ |
| 5 | **This project on your computer** | The code itself | — |

Verify the tools:

```bash
node --version      # v18.x or higher
python3 --version   # Python 3.11.x
```

> ⚠️ **Use Python 3.11 exactly.** The AWS function we create later runs Python
> 3.11. If you build the backend with a different version, it can crash on AWS.
> If you have several Python versions, use `python3.11` in the commands below.

### Pick ONE region and never change it

AWS runs in "regions" (data centres around the world). Everything you create
must live in the **same region**.

This guide uses **`ap-south-1` (Mumbai)** as the example. If you prefer another
(e.g. `us-east-1`, `ap-southeast-2`), pick it now and use it *everywhere*.

> Where to see your region: top-right corner of the AWS Console shows the
> current region. Click it to switch.

---

## The resources you will create

Create them **in this order** — later steps depend on earlier ones.

| Step | Resource | AWS service | Name used in this guide |
|------|----------|-------------|--------------------------|
| 1 | 5 database tables | DynamoDB | `vaanilink-tasks`, `vaanilink-members`, `vaanilink-sessions`, `vaanilink-whiteboard`, `vaanilink-ws-connections` |
| 2 | Permission role | IAM | `vaanilink-lambda-role` |
| 3 | Backend package | (your computer) | `vaanilink-lambda.zip` |
| 4 | Backend function | Lambda | `vaanilink-api` |
| 5 | API | API Gateway | `vaanilink-api` |
| 6 | Your admin account | DynamoDB | a row in `vaanilink-members` |
| 7 | Website bucket | S3 | `vaanilink-frontend-<yourname>` |
| 8 | HTTPS + CDN | CloudFront | (auto-named) |
| 9 | *(optional)* live sync | API Gateway WebSocket | `vaanilink-websocket` |

---

## How to read this guide

- **Menu paths** look like: `Console → search "DynamoDB" → Create table`.
- **Values to type** are shown in `code boxes`. Copy them exactly.
- **`<angle brackets>`** mean "replace this with your own value".
  Example: `vaanilink-frontend-<yourname>` → `vaanilink-frontend-sara`.
- When a step says **"Wait until…"**, actually wait. AWS needs a few seconds.
- Keep a notes file open and paste the values marked **📌 SAVE THIS** as you go.

---

## PART 1 — Create the database tables (DynamoDB)

We need **five** tables. They are tiny and cost nothing at rest. For each one:
create it with **one** "partition key", leave everything else default.

### 1.1 Open DynamoDB

`Console → in the search bar type "DynamoDB" → click DynamoDB → Tables → Create table`

### 1.2 Create each table

Repeat these five times. Only the **table name** and the **partition key**
change.

| Table name | Partition key | Type |
|------------|---------------|------|
| `vaanilink-tasks` | `id` | String |
| `vaanilink-members` | `id` | String |
| `vaanilink-sessions` | `token` | String |
| `vaanilink-whiteboard` | `board_id` | String |
| `vaanilink-ws-connections` | `connectionId` | String |

For each table:

1. **Table name**: type the name from the table above.
2. **Partition key**: type the key name from the table above.
3. **Partition key type**: choose **String**.
4. Leave **Sort key** empty and **Table settings** as **Default settings**.
5. Click **Create table**.
6. Wait until **Status = Active** (about 10 seconds), then create the next one.

> 💡 "Partition key" is just the column that uniquely identifies each row.
> "String" means text. That's all you need to know here.

✅ **Done with Part 1 when** you can see all five tables listed and Active.

---

## PART 2 — Create the permission role (IAM)

Lambda needs permission to read and write your tables. You grant that with a
**role** — think of it as an ID badge.

### 2.1 Open IAM

`Console → search "IAM" → click IAM → left sidebar: Roles → Create role`

### 2.2 Choose what can use the role

1. **Trusted entity type**: `AWS service`
2. **Use case**: `Lambda`
3. Click **Next**

### 2.3 Attach permissions

In the search box, find and tick these two policies:

- `AWSLambdaBasicExecutionRole` — lets the function write logs (so you can debug)
- `AmazonDynamoDBFullAccess` — lets the function use your tables

Click **Next**.

### 2.4 Name and create

1. **Role name**: `vaanilink-lambda-role`
2. Click **Create role**.

📌 **SAVE THIS:** role name = `vaanilink-lambda-role`

✅ **Done with Part 2 when** the role appears in the Roles list.

---

## PART 3 — Build the backend package

AWS Lambda cannot install Python packages for you, so we bundle the backend
*and* its dependencies into a single **.zip** file on your computer, then upload
it.

> **What is a Lambda "package"?** A zip containing your code plus every library
> it imports. Lambda unzips it and runs it.

### 3.1 Make a clean build folder

Open a terminal in the project's `backend` folder:

```bash
cd backend
```

Create a fresh staging folder and copy the app code into it:

```bash
# Linux / macOS
rm -rf /tmp/vl-pkg && mkdir -p /tmp/vl-pkg
cp -r app /tmp/vl-pkg/
cp lambda_handler.py /tmp/vl-pkg/
```

```powershell
# Windows PowerShell
Remove-Item -Recurse -Force $env:TEMP\vl-pkg -ErrorAction Ignore
New-Item -ItemType Directory -Force $env:TEMP\vl-pkg | Out-Null
Copy-Item -Recurse app $env:TEMP\vl-pkg\
Copy-Item lambda_handler.py $env:TEMP\vl-pkg\
```

> On Windows, replace `/tmp/vl-pkg` with `$env:TEMP\vl-pkg` in every command
> below, and use `python` instead of `python3`.

### 3.2 Install the dependencies for AWS (not for your machine)

This is the step beginners get wrong. AWS runs on a specific kind of Linux, so
we must download Linux versions of the libraries — not the ones for your own
computer.

```bash
pip install -r requirements.txt --target /tmp/vl-pkg \
  --platform manylinux2014_x86_64 \
  --implementation cp \
  --python-version 3.11 \
  --only-binary=:all:
```

What the flags mean (you don't need to memorise them):

| Flag | Meaning |
|------|---------|
| `--target /tmp/vl-pkg` | put the libraries *into* our folder |
| `--platform manylinux2014_x86_64` | download the **Linux** versions |
| `--implementation cp` | match AWS's Python (CPython) |
| `--python-version 3.11` | match AWS's Python version |
| `--only-binary=:all:` | don't compile anything — grab ready-made files |

### 3.3 Remove junk files

```bash
find /tmp/vl-pkg -type d -name "__pycache__" -exec rm -rf {} + 2>/dev/null
find /tmp/vl-pkg -name "*.pyc" -delete 2>/dev/null
```

### 3.4 Zip it up

```bash
cd /tmp/vl-pkg
zip -r /tmp/vaanilink-lambda.zip .
```

No `zip` command on Windows? Use this one-liner instead:

```bash
python3 -c "import shutil; shutil.make_archive('/tmp/vaanilink-lambda','zip','/tmp/vl-pkg'); print('created /tmp/vaanilink-lambda.zip')"
```

📌 **SAVE THIS:** the file `/tmp/vaanilink-lambda.zip` (~26 MB).

> ⚠️ **Zip-root rule:** `lambda_handler.py` and the `app` folder must sit at the
> **top** of the zip (not inside a sub-folder). The commands above do this
> correctly — if you zip manually, zip the *contents* of the folder, not the
> folder itself.

✅ **Done with Part 3 when** `/tmp/vaanilink-lambda.zip` exists.

---

## PART 4 — Create the backend function (Lambda)

### 4.1 Create the function

`Console → search "Lambda" → click Lambda → Create function`

1. Choose **Author from scratch**.
2. **Function name**: `vaanilink-api`
3. **Runtime**: `Python 3.11`
4. **Architecture**: `x86_64`
5. Expand **Change default execution role** → choose **Use an existing role** →
   select `vaanilink-lambda-role`.
6. Click **Create function**.

### 4.2 Give it more time and memory

`Configuration → General configuration → Edit`

- **Memory**: `512 MB`
- **Timeout**: `30 seconds`  *(speech + AI can be slow)*
- Click **Save**.

### 4.3 Add the environment variables

`Configuration → Environment variables → Edit → Add environment variable`

Add these **seven** rows (Key on the left, Value on the right):

| Key | Value |
|-----|-------|
| `GROQ_API_KEY` | your `gsk_...` key |
| `AI_PROVIDER` | `groq` |
| `GROQ_MODEL` | `openai/gpt-oss-20b` |
| `DEFAULT_TIMEZONE` | `Asia/Kolkata` |
| `DYNAMODB_TABLE` | `vaanilink-tasks` |
| `DYNAMODB_MEMBERS_TABLE` | `vaanilink-members` |
| `DYNAMODB_WHITEBOARD_TABLE` | `vaanilink-whiteboard` |

Click **Save**.

> ⚠️ **Important:** in the AWS Console, editing environment variables replaces
> the **whole list**. Whenever you come back to change one, re-check that all
> seven are still present before saving.

### 4.4 Upload the backend code

1. Go to the **Code** tab.
2. Click **Upload from → .zip file**.
3. Choose `/tmp/vaanilink-lambda.zip` and click **Save**.
4. Wait for "Successfully uploaded" (~10–30 seconds).

### 4.5 Set the handler

`Code tab → Runtime settings → Edit`

- **Handler**: `lambda_handler.handler`
- Click **Save**.

> "Handler" = "which function should I run when called?" It's
> `file.function`, i.e. `lambda_handler.py` → `handler`.

### 4.6 Quick test

1. Click the **Test** tab → **Create new event**.
2. Event name: `health-test`
3. Replace the JSON with:

```json
{
  "version": "2.0",
  "rawPath": "/health",
  "rawQueryString": "",
  "headers": { "host": "test" },
  "requestContext": { "http": { "method": "GET", "path": "/health" }, "stage": "$default" },
  "isBase64Encoded": false
}
```

4. Click **Save**, then **Test**.
5. You should see `statusCode: 200` and a body containing `"status":"ok"`.

✅ **Done with Part 4 when** the test returns a 200 with `"status":"ok"`.

---

## PART 5 — Create the API (API Gateway)

The API is the public "front door" that forwards requests to your Lambda.

### 5.1 Create the HTTP API

`Console → search "API Gateway" → click API Gateway → Create API → under "HTTP API" click Build`

1. **Add integration**: `Lambda`
2. **Lambda function**: `vaanilink-api` (the one you just made)
3. **API name**: `vaanilink-api`
4. Click **Next**.

> 💡 Use **HTTP API**, not REST API. It's cheaper, simpler, and enough for us.

### 5.2 Add routes

We only need **two** routes. The second one is a "catch-all" that forwards every
path to your function — no need to list each endpoint.

On the *Configure routes* screen:

1. **Method**: `ANY` — **Path**: `/{proxy+}`  → click **Create**
2. **Method**: `GET` — **Path**: `/health`  → click **Create**

> `{proxy+}` means "match any path after the slash". So `/api/tasks`,
> `/api/auth/login`, `/api/voice/process-text`, etc. all reach your Lambda.

Click **Next** (this is the "stages" screen — keep the default stage).

### 5.3 Create it

Click **Next** → **Create**. The API is created.

### 5.4 Note your Invoke URL

At the top of the API page you'll see **Invoke URL**, e.g.:

```
https://abc123xyz.execute-api.ap-south-1.amazonaws.com
```

📌 **SAVE THIS:** your API base URL.

> ⚠️ If you created a **named stage** (like `prod`) instead of the default
> `$default` stage, every URL needs `/prod` on the end:
> `https://abc123xyz.execute-api.ap-south-1.amazonaws.com/prod`.
> Use whichever matches your API's stage. The frontend will be told the exact
> value in Part 7.

### 5.5 Allow your website to call the API (CORS)

`Left sidebar → CORS → Configure`

| Setting | Value |
|---------|-------|
| Access-Control-Allow-Origin | `*` |
| Access-Control-Allow-Headers | `Content-Type,Authorization,X-Groq-Key,X-User-Timezone` |
| Access-Control-Allow-Methods | `GET,POST,PATCH,DELETE,OPTIONS` |
| Max age | `600` |

Click **Save**.

> "CORS" is a browser safety rule about which websites may talk to your API.
> `*` means "allow any website" — fine for a personal project. The backend also
> sets these headers itself, so preflight requests are handled either way.

### 5.6 Make sure the Lambda permission exists

When you created the integration, the Console added an automatic permission for
API Gateway to invoke your Lambda. If you ever see `Internal Server Error` on
every route, come back here: `Lambda → vaanilink-api → Configuration →
Permissions` should list a resource-based policy for API Gateway. Re-creating
the integration fixes a missing permission.

✅ **Done with Part 5 when** you have your API base URL saved.

---

## PART 6 — Create your first login account

The website's login screen lists the team members stored in your database. On
AWS, that list starts **empty**, so we add the admin by hand. Do this once.

### 6.1 Open the members table

`Console → DynamoDB → Tables → vaanilink-members → Explore table items`

### 6.2 Create the admin item

1. Click **Create item**.
2. In the top-right of the item editor, switch to **JSON view**.
3. Replace the contents with exactly this:

```json
{
  "id":    { "S": "admin-0001" },
  "name":  { "S": "Admin" },
  "color": { "S": "#f59e0b" },
  "role":  { "S": "admin" },
  "pin":   { "S": "1234" }
}
```

4. Click **Create item**.

📌 **SAVE THIS:** username `Admin`, PIN `1234`.

> The `{ "S": "..." }` wrapper just means "this is a String". It's DynamoDB's
> way of describing the type of each value.

> 🔐 Change the PIN later from the app's **Team** tab once you're logged in.

✅ **Done with Part 6 when** the item appears in the table.

---

## PART 7 — Upload the website (S3)

### 7.1 Point the website at your API

Open `frontend/.env.production` in a text editor and replace the placeholder
with **your** API URL from Part 5.4 (no trailing `/api`):

```
VITE_API_URL=https://abc123xyz.execute-api.ap-south-1.amazonaws.com
```

Save the file.

### 7.2 Build the website

```bash
cd frontend
npm install        # first time only — downloads libraries
npm run build
```

This creates a `dist/` folder containing `index.html` and an `assets/` folder.
**That `dist/` folder is what goes to AWS.**

> ⚠️ On some external/network drives `npm install` fails with a symlink error
> (`EPERM`). If that happens, move the project to your main disk (e.g. your home
> folder) and run it again.

### 7.3 Create the S3 bucket

`Console → search "S3" → click S3 → Create bucket`

1. **Bucket name**: `vaanilink-frontend-<yourname>` (must be globally unique —
   add numbers if needed, e.g. `vaanilink-frontend-sara2026`)
2. **Region**: the **same** region you chose (e.g. `ap-south-1`).
3. Leave **Block all public access** checked (**ON**) — we'll grant access
   through CloudFront instead, which is safer.
4. Click **Create bucket**.

📌 **SAVE THIS:** bucket name.

### 7.4 Upload the website files

1. Open your new bucket.
2. Click **Upload**.
3. Click **Add files** → select `dist/index.html`.
4. Click **Add folder** → select the whole `dist/assets` folder.
5. Click **Upload** and wait for it to finish.

After uploading, the bucket should look like:

```
vaanilink-frontend-<yourname>/
  index.html
  assets/
    index-abc123.js
    index-def456.css
    ...
```

> ⚠️ `index.html` must be at the **top level** of the bucket — not inside a
> `dist/` sub-folder. Upload the *contents* of `dist`, not the folder itself.
> The S3 Console sets the correct file type (`.js` → JavaScript, etc.) for you.

✅ **Done with Part 7 when** `index.html` and `assets/` are visible in the bucket.

---

## PART 8 — Serve the website with HTTPS (CloudFront)

S3 alone doesn't give you HTTPS, and **the microphone only works over HTTPS**.
CloudFront adds HTTPS *and* makes the site load fast worldwide.

### 8.1 Create the distribution

`Console → search "CloudFront" → click CloudFront → Create distribution`

**Origin:**
1. **Origin domain**: click the box and pick your S3 bucket
   (`vaanilink-frontend-<yourname>.s3.<region>.amazonaws.com`).
2. **Origin access**: choose **Origin access control settings (recommended)**.
   - Click **Create control setting** → Name: `vaanilink-oac` →
     **Create**.
   - Make sure the new setting is selected.
   - A banner will say the bucket policy needs updating — click
     **Copy policy** (we'll paste it in 8.2).

**Viewer:**
3. **Viewer protocol policy**: `Redirect HTTP to HTTPS`.
4. **Allowed HTTP methods**: leave the default (`GET, HEAD`).

**Settings:**
5. **Default root object**: `index.html`
   *(Without this, opening the CloudFront address shows an "Access Denied"
   error instead of the site.)*
6. Click **Create distribution**.

### 8.2 Give CloudFront access to the bucket

If you copied the policy in 8.1:

1. `Console → S3 → your bucket → Permissions → Bucket policy → Edit`
2. Paste the copied policy, then **Save changes**.

> (Newer Consoles do this automatically when you toggle "Allow private S3
> bucket access to CloudFront" — if the bucket policy already mentions
> CloudFront, you're done.)

### 8.3 Wait, then copy the address

CloudFront takes **5–10 minutes** to deploy. Its **Status** will change from
*Deploying* to *Enabled*.

Copy the **Distribution domain name**, e.g.:

```
d1234abcd5678.cloudfront.net
```

📌 **SAVE THIS:** your website address = `https://` + that domain.

✅ **Done with Part 8 when** the status is **Enabled**.

---

## PART 9 — Test everything

1. Open your CloudFront address in a browser:
   `https://d1234abcd5678.cloudfront.net`
   You should see the VaaniLink **login screen**.

2. Log in with:

   | Username | Password |
   |----------|----------|
   | `Admin` | `1234` |

3. If the login screen says *"Username not found"*, your admin row from Part 6
   is missing — go back and add it.

4. Check the API directly in a new tab:
   `https://<your-api-url>/health`
   → should return `{"status":"ok", ...}`.
   *(Remember the `/prod` suffix if you used a named stage.)*

5. **Test voice:** click the mic, allow microphone access, and say something
   like *"Call Rahul tomorrow at 5, high priority"*.
   A task card should appear.

6. **Test the board:** create a task manually, tick it complete, delete it.

7. **Test the team:** open the **Team** tab, add a member with a colour and PIN.

8. If something fails, open DevTools (`F12`) → **Console** and look for red
   errors, then see [Troubleshooting](#troubleshooting).

🎉 **If you got this far, VaaniLink is live on the internet.**

---

## PART 10 — Optional: live whiteboard sync (WebSocket)

The **Sabha-Sadan** whiteboard already saves and loads over HTTPS. This optional
part adds **live** collaboration (drawings appear on everyone's screen
instantly) using a WebSocket API. **Skip it if you don't need it.**

### 10.1 Create the WebSocket connection table

Already done in Part 1 — `vaanilink-ws-connections` (partition key
`connectionId`, String).

### 10.2 Create the WebSocket Lambda

The code is in `backend/websocket_handler.py`. Package it the same way as
Part 3, but zip **just that file** (it only needs `boto3`, which AWS already
provides):

```bash
cd backend
rm -rf /tmp/vl-ws && mkdir -p /tmp/vl-ws
cp websocket_handler.py /tmp/vl-ws/
cd /tmp/vl-ws && zip -r /tmp/vaanilink-websocket.zip .
```

Then, in the Console:

1. `Lambda → Create function → Author from scratch`
2. **Function name**: `vaanilink-websocket`
3. **Runtime**: `Python 3.11`
4. **Permissions**: **Use an existing role** → `vaanilink-lambda-role`
5. Click **Create function**.
6. **Handler**: `websocket_handler.lambda_handler` (`Runtime settings → Edit`).
7. **Environment variables** → add:

   | Key | Value |
   |-----|-------|
   | `WS_TABLE` | `vaanilink-ws-connections` |

8. **Code → Upload from → .zip file** → upload `/tmp/vaanilink-websocket.zip`.

The WebSocket Lambda also needs permission to *send* messages back to clients.
Add an inline policy to the role:

`IAM → Roles → vaanilink-lambda-role → Add permissions → Create inline policy →
JSON`:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": "execute-api:ManageConnections",
      "Resource": "arn:aws:execute-api:*:*:*"
    }
  ]
}
```

Name it `ws-manage-connections` and save.

### 10.3 Create the WebSocket API

`Console → API Gateway → Create API → WebSocket → Build`

1. **API name**: `vaanilink-websocket`
2. **Route selection expression**: `$request.body.action`
3. Click **Next**.
4. **Add integration**: Lambda → `vaanilink-websocket` (leave everything else).
5. Click **Next**.
6. **Route key**: `$connect` → **Create**. Repeat for `$disconnect` and
   `$default`.
7. Click **Next** → **Create and deploy**.
8. **Stage name**: `prod` → **Deploy**.

Copy the **WebSocket URL** (starts with `wss://`).

### 10.4 Tell the frontend about it

In `frontend/.env.production`, set:

```
VITE_WS_URL=wss://abc123xyz.execute-api.ap-south-1.amazonaws.com/prod
```

Then rebuild and re-upload:

```bash
cd frontend
npm run build
```

Upload the new `dist/` contents to your S3 bucket again (Part 7.4), then
invalidate the cache (see Troubleshooting → "changes don't show up").

✅ The whiteboard badge should now read **Live**.

---


### Reading CloudWatch logs (the most useful skill)

1. `Lambda → vaanilink-api → Monitor → View CloudWatch logs`
2. Open the newest **log stream**.
3. Scroll to the bottom — the error and its "traceback" are there.
4. Search the message text in a search engine; AWS errors are well documented.

---



## Appendix — all the values you saved

Fill this in as you go; it's your map of the deployment.

| What | Your value |
|------|------------|
| Region | ______________________ |
| API base URL | ______________________ |
| S3 bucket name | ______________________ |
| CloudFront domain | ______________________ |
| WebSocket URL *(optional)* | ______________________ |
| Admin username / PIN | `Admin` / `1234` |

**You did it. VaaniLink is online.** 🎉
