
"""
WebSocket Lambda handler for Sabha-Sadan real-time whiteboard sync.
Handles $connect, $disconnect, and $default routes.
Broadcasts drawing changes to all connected team members.
"""
import json
import os
import boto3

REGION = os.environ.get("AWS_REGION", "ap-southeast-2")
WS_TABLE = os.environ.get("WS_TABLE", "vaanilink-ws-connections")
dynamodb = boto3.resource("dynamodb", region_name=REGION)
table = dynamodb.Table(WS_TABLE)


def get_connection_ids():
    """Get all active connection IDs."""
    resp = table.scan(ProjectionExpression="connectionId")
    return [item["connectionId"] for item in resp.get("Items", [])]


def send_to_connection(connection_id, data, domain, stage):
    """Send a message to a specific WebSocket connection."""
    endpoint = f"https://{domain}/{stage}"
    client = boto3.client("apigatewaymanagementapi", endpoint_url=endpoint, region_name=REGION)
    try:
        client.post_to_connection(ConnectionId=connection_id, Data=json.dumps(data))
    except Exception:
        # Connection is stale, clean it up
        try:
            table.delete_item(Key={"connectionId": connection_id})
        except Exception:
            pass


def lambda_handler(event, context):
    """Handle WebSocket events."""
    print(f"WebSocket event: {json.dumps(event)}")
    
    route_key = event.get("requestContext", {}).get("routeKey", "")
    connection_id = event.get("requestContext", {}).get("connectionId", "")
    domain = event.get("requestContext", {}).get("domainName", "")
    stage = event.get("requestContext", {}).get("stage", "")
    
    if route_key == "$connect":
        # Store the connection
        table.put_item(Item={
            "connectionId": connection_id,
            "connectedAt": event.get("requestContext", {}).get("connectedAt", ""),
        })
        print(f"Client connected: {connection_id}")
        return {"statusCode": 200, "body": "Connected"}
    
    elif route_key == "$disconnect":
        # Remove the connection
        try:
            table.delete_item(Key={"connectionId": connection_id})
        except Exception:
            pass
        print(f"Client disconnected: {connection_id}")
        return {"statusCode": 200, "body": "Disconnected"}
    
    else:
        # Broadcast drawing update to all other connected clients
        try:
            body = event.get("body", "{}")
            if isinstance(body, str):
                data = json.loads(body)
            else:
                data = body
            
            # Add sender info
            data["_from"] = connection_id
            data["_timestamp"] = context.aws_request_id
            
            # Broadcast to all connected clients
            connections = get_connection_ids()
            for conn_id in connections:
                if conn_id != connection_id:  # Don't echo back to sender
                    send_to_connection(conn_id, data, domain, stage)
            
            print(f"Broadcast to {len(connections)} connections")
        except Exception as e:
            print(f"Broadcast error: {e}")
        
        return {"statusCode": 200, "body": "OK"}
