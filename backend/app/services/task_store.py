"""
Task storage layer.
Uses DynamoDB when running on AWS Lambda, SQLite for local development.
Switch is automatic based on AWS_EXECUTION_ENV environment variable.
"""
import os
import uuid
from datetime import datetime
from typing import List, Optional

IS_LAMBDA = os.environ.get("AWS_EXECUTION_ENV") is not None

if IS_LAMBDA:
    # ============================================================
    # DynamoDB Implementation (AWS Lambda)
    # ============================================================
    import boto3
    from app.core.config import settings
    from app.schemas.task import Task, TaskCreate, TaskUpdate

    dynamodb = boto3.resource("dynamodb")
    _table_name = os.environ.get("DYNAMODB_TABLE", "vaanilink-tasks")
    table = dynamodb.Table(_table_name)

    def create_task(data: TaskCreate) -> Task:
        task_id = str(uuid.uuid4())
        now_iso = datetime.now().isoformat()
        item = {
            "id": task_id,
            "title": data.title,
            "description": data.description or "",
            "scheduled_date": data.scheduled_date or "",
            "scheduled_time": data.scheduled_time or "",
            "priority": data.priority,
            "category": data.category,
            "status": "pending",
            "reminder_required": data.reminder_required,
            "original_transcript": data.original_transcript or "",
            "language": data.language or "",
            "assigned_to": data.assigned_to or "",
            "created_at": now_iso,
        }
        table.put_item(Item=item)
        return Task(
            id=task_id, title=data.title, description=data.description,
            scheduled_date=data.scheduled_date, scheduled_time=data.scheduled_time,
            priority=data.priority, category=data.category, status="pending",
            reminder_required=data.reminder_required,
            original_transcript=data.original_transcript, language=data.language,
            assigned_to=data.assigned_to,
            created_at=now_iso,
        )

    def get_tasks(status: Optional[str] = None, assigned_to: Optional[str] = None) -> List[Task]:
        if status:
            resp = table.scan(
                FilterExpression="#s = :st",
                ExpressionAttributeNames={"#s": "status"},
                ExpressionAttributeValues={":st": status},
            )
        else:
            resp = table.scan()
        items = resp.get("Items", [])
        while "LastEvaluatedKey" in resp:
            if status:
                resp = table.scan(
                    FilterExpression="#s = :st",
                    ExpressionAttributeNames={"#s": "status"},
                    ExpressionAttributeValues={":st": status},
                    ExclusiveStartKey=resp["LastEvaluatedKey"],
                )
            else:
                resp = table.scan(ExclusiveStartKey=resp["LastEvaluatedKey"])
            items.extend(resp.get("Items", []))
        tasks = [_item_to_task(i) for i in items]
        if assigned_to is not None:
            tasks = [t for t in tasks if t.assigned_to == assigned_to]
        return tasks

    def get_task(task_id: str) -> Optional[Task]:
        resp = table.get_item(Key={"id": task_id})
        item = resp.get("Item")
        return _item_to_task(item) if item else None

    def update_task(task_id: str, update_data: TaskUpdate) -> Optional[Task]:
        task = get_task(task_id)
        if not task:
            return None
        updates = {}
        if update_data.title is not None:
            updates["title"] = update_data.title
        if update_data.description is not None:
            updates["description"] = update_data.description
        if update_data.scheduled_date is not None:
            updates["scheduled_date"] = update_data.scheduled_date
        if update_data.scheduled_time is not None:
            updates["scheduled_time"] = update_data.scheduled_time
        if update_data.priority is not None:
            updates["priority"] = update_data.priority
        if update_data.category is not None:
            updates["category"] = update_data.category
        if update_data.status is not None:
            updates["status"] = update_data.status
        if update_data.reminder_required is not None:
            updates["reminder_required"] = update_data.reminder_required
        if update_data.assigned_to is not None:
            updates["assigned_to"] = update_data.assigned_to
        if updates:
            set_clauses = [f"#k{i} = :v{i}" for i in range(len(updates))]
            expr_names = {f"#k{i}": k for i, k in enumerate(updates.keys())}
            expr_values = {f":v{i}": v for i, v in enumerate(updates.values())}
            table.update_item(
                Key={"id": task_id},
                UpdateExpression=f"SET {', '.join(set_clauses)}",
                ExpressionAttributeNames=expr_names,
                ExpressionAttributeValues=expr_values,
            )
        return get_task(task_id)

    def delete_task(task_id: str) -> bool:
        resp = table.delete_item(Key={"id": task_id}, ReturnValues="ALL_OLD")
        return "Attributes" in resp

    def toggle_task_status(task_id: str) -> Optional[Task]:
        task = get_task(task_id)
        if not task:
            return None
        new_status = "completed" if task.status == "pending" else "pending"
        table.update_item(
            Key={"id": task_id},
            UpdateExpression="SET #s = :ns",
            ExpressionAttributeNames={"#s": "status"},
            ExpressionAttributeValues={":ns": new_status},
        )
        return get_task(task_id)

    def _item_to_task(item: dict) -> Task:
        return Task(
            id=item["id"],
            title=item["title"],
            description=item.get("description"),
            scheduled_date=item.get("scheduled_date"),
            scheduled_time=item.get("scheduled_time"),
            priority=item.get("priority", "medium"),
            category=item.get("category", "general"),
            status=item.get("status", "pending"),
            reminder_required=item.get("reminder_required", True),
            original_transcript=item.get("original_transcript", ""),
            language=item.get("language", ""),
            assigned_to=item.get("assigned_to"),
            created_at=item.get("created_at", ""),
        )

else:
    # ============================================================
    # SQLite Implementation (Local Development)
    # ============================================================
    import sqlite3
    from app.core.config import settings
    from app.schemas.task import Task, TaskCreate, TaskUpdate

    def get_db_connection():
        conn = sqlite3.connect(settings.DATABASE_PATH)
        conn.row_factory = sqlite3.Row
        return conn

    def init_db():
        conn = get_db_connection()
        with conn:
            conn.execute("""
                CREATE TABLE IF NOT EXISTS tasks (
                    id TEXT PRIMARY KEY,
                    title TEXT NOT NULL,
                    description TEXT,
                    scheduled_date TEXT,
                    scheduled_time TEXT,
                    priority TEXT DEFAULT 'medium',
                    category TEXT DEFAULT 'general',
                    status TEXT DEFAULT 'pending',
                    reminder_required INTEGER DEFAULT 1,
                    original_transcript TEXT,
                    language TEXT,
                    assigned_to TEXT,
                    created_at TEXT NOT NULL
                )
            """)
            # Add assigned_to column if it doesn't exist (migration)
            cursor = conn.cursor()
            cursor.execute("PRAGMA table_info(tasks)")
            columns = [row[1] for row in cursor.fetchall()]
            if "assigned_to" not in columns:
                cursor.execute("ALTER TABLE tasks ADD COLUMN assigned_to TEXT")
            cursor.execute("SELECT COUNT(*) FROM tasks")
            count = cursor.fetchone()[0]
            if count == 0:
                today_str = datetime.now().strftime("%Y-%m-%d")
                now_iso = datetime.now().isoformat()
                sample_tasks = [
                    (str(uuid.uuid4()), "Submit DBMS assignment", "Database assignment submission", today_str, "10:00", "medium", "study", "pending", 1, "Kal subah 10 baje database ka assignment submit karna hai", "hinglish", None, now_iso),
                    (str(uuid.uuid4()), "Call Rahul at 6 PM", "Call Rahul about project updates", today_str, "18:00", "medium", "work", "pending", 1, "Call Rahul at 6 PM", "en", None, now_iso),
                    (str(uuid.uuid4()), "Gym at 7 PM", "Evening workout session", today_str, "19:00", "low", "health", "pending", 1, "Gym at 7 PM", "en", None, now_iso),
                ]
                conn.executemany("""
                    INSERT INTO tasks (
                        id, title, description, scheduled_date, scheduled_time,
                        priority, category, status, reminder_required,
                        original_transcript, language, assigned_to, created_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """, sample_tasks)
        conn.close()

    init_db()

    def create_task(data: TaskCreate) -> Task:
        task_id = str(uuid.uuid4())
        now_iso = datetime.now().isoformat()
        conn = get_db_connection()
        with conn:
            conn.execute("""
                INSERT INTO tasks (
                    id, title, description, scheduled_date, scheduled_time,
                    priority, category, status, reminder_required,
                    original_transcript, language, assigned_to, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?, ?, ?)
            """, (
                task_id, data.title, data.description, data.scheduled_date,
                data.scheduled_time, data.priority, data.category,
                1 if data.reminder_required else 0, data.original_transcript,
                data.language, data.assigned_to, now_iso
            ))
        conn.close()
        return Task(
            id=task_id, title=data.title, description=data.description,
            scheduled_date=data.scheduled_date, scheduled_time=data.scheduled_time,
            priority=data.priority, category=data.category, status="pending",
            reminder_required=data.reminder_required,
            original_transcript=data.original_transcript, language=data.language,
            assigned_to=data.assigned_to,
            created_at=now_iso,
        )

    def get_tasks(status: Optional[str] = None, assigned_to: Optional[str] = None) -> List[Task]:
        conn = get_db_connection()
        cursor = conn.cursor()
        if status:
            cursor.execute("SELECT * FROM tasks WHERE status = ? ORDER BY scheduled_date ASC, scheduled_time ASC", (status,))
        else:
            cursor.execute("SELECT * FROM tasks ORDER BY status ASC, scheduled_date ASC, scheduled_time ASC")
        rows = cursor.fetchall()
        conn.close()
        tasks = []
        for row in rows:
            tasks.append(Task(
                id=row["id"], title=row["title"], description=row["description"],
                scheduled_date=row["scheduled_date"], scheduled_time=row["scheduled_time"],
                priority=row["priority"], category=row["category"],
                status=row["status"], reminder_required=bool(row["reminder_required"]),
                original_transcript=row["original_transcript"], language=row["language"],
                assigned_to=row["assigned_to"],
                created_at=row["created_at"],
            ))
        if assigned_to is not None:
            tasks = [t for t in tasks if t.assigned_to == assigned_to]
        return tasks

    def get_task(task_id: str) -> Optional[Task]:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM tasks WHERE id = ?", (task_id,))
        row = cursor.fetchone()
        conn.close()
        if not row:
            return None
        return Task(
            id=row["id"], title=row["title"], description=row["description"],
            scheduled_date=row["scheduled_date"], scheduled_time=row["scheduled_time"],
            priority=row["priority"], category=row["category"],
            status=row["status"], reminder_required=bool(row["reminder_required"]),
            original_transcript=row["original_transcript"], language=row["language"],
            assigned_to=row["assigned_to"],
            created_at=row["created_at"],
        )

    def update_task(task_id: str, update_data: TaskUpdate) -> Optional[Task]:
        task = get_task(task_id)
        if not task:
            return None
        updates = {}
        if update_data.title is not None:
            updates["title"] = update_data.title
        if update_data.description is not None:
            updates["description"] = update_data.description
        if update_data.scheduled_date is not None:
            updates["scheduled_date"] = update_data.scheduled_date
        if update_data.scheduled_time is not None:
            updates["scheduled_time"] = update_data.scheduled_time
        if update_data.priority is not None:
            updates["priority"] = update_data.priority
        if update_data.category is not None:
            updates["category"] = update_data.category
        if update_data.status is not None:
            updates["status"] = update_data.status
        if update_data.reminder_required is not None:
            updates["reminder_required"] = 1 if update_data.reminder_required else 0
        if update_data.assigned_to is not None:
            updates["assigned_to"] = update_data.assigned_to
        if updates:
            set_clauses = [f"{k} = ?" for k in updates.keys()]
            values = list(updates.values()) + [task_id]
            sql = f"UPDATE tasks SET {', '.join(set_clauses)} WHERE id = ?"
            conn = get_db_connection()
            with conn:
                conn.execute(sql, values)
            conn.close()
        return get_task(task_id)

    def delete_task(task_id: str) -> bool:
        conn = get_db_connection()
        with conn:
            cursor = conn.execute("DELETE FROM tasks WHERE id = ?", (task_id,))
            deleted = cursor.rowcount > 0
        conn.close()
        return deleted

    def toggle_task_status(task_id: str) -> Optional[Task]:
        task = get_task(task_id)
        if not task:
            return None
        new_status = "completed" if task.status == "pending" else "pending"
        return update_task(task_id, TaskUpdate(status=new_status))
