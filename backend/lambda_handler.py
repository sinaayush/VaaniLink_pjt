"""
AWS Lambda entry point for VaaniLink AI.
Wraps the FastAPI ASGI app to run on Lambda with API Gateway v2 events.
"""
import json
import base64
import asyncio
import traceback
from app.main import app


def lambda_handler(event, context):
    """Handle API Gateway v2 events and pass them to the FastAPI app."""
    try:
        request_context = event.get("requestContext", {})
        http = request_context.get("http", {})
        method = http.get("method", "GET")
        raw_path = event.get("rawPath", "/")
        stage = request_context.get("stage", "$default")
        if stage != "$default" and raw_path.startswith(f"/{stage}"):
            path = raw_path[len(f"/{stage}"):] or "/"
        else:
            path = raw_path
        query = event.get("rawQueryString", "")
        headers = {k.lower(): v for k, v in event.get("headers", {}).items()}

        body = event.get("body", "")
        if event.get("isBase64Encoded"):
            body = base64.b64decode(body)
        elif isinstance(body, str):
            body = body.encode("utf-8")

        scope = {
            "type": "http",
            "asgi": {"version": "3.0", "spec_version": "2.3"},
            "http_version": "1.1",
            "method": method,
            "scheme": headers.get("x-forwarded-proto", "https"),
            "path": path,
            "raw_path": path.encode("utf-8"),
            "query_string": query.encode("utf-8"),
            "root_path": "",
            "headers": [(k.encode("utf-8"), v.encode("utf-8")) for k, v in headers.items()],
            "client": (headers.get("x-forwarded-for", "127.0.0.1").split(",")[0].strip(), 0),
            "server": (headers.get("host", "lambda"), 443),
        }

        messages = [{"type": "http.request", "body": body, "more_body": False}]
        response_started = False
        status_code = 500
        response_headers = []
        response_body = b""

        async def receive():
            return messages.pop(0) if messages else {"type": "http.disconnect"}

        async def send(message):
            nonlocal response_started, status_code, response_headers, response_body
            if message["type"] == "http.response.start":
                response_started = True
                status_code = message["status"]
                response_headers = message.get("headers", [])
            elif message["type"] == "http.response.body":
                response_body += message.get("body", b"")

        asyncio.run(app(scope, receive, send))

        return {
            "statusCode": status_code,
            "headers": {k.decode("utf-8"): v.decode("utf-8") for k, v in response_headers},
            "body": response_body.decode("utf-8"),
            "isBase64Encoded": False,
        }
    except Exception as e:
        traceback.print_exc()
        return {
            "statusCode": 500,
            "headers": {"content-type": "application/json"},
            "body": json.dumps({"detail": str(e)}),
            "isBase64Encoded": False,
        }


handler = lambda_handler
