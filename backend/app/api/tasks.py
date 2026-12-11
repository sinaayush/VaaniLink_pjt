import logging
from typing import List, Optional

from fastapi import APIRouter, HTTPException, Query, Header

from app.schemas.task import Task, TaskCreate, TaskUpdate
from app.services import task_store
from app.api.auth import get_current_user
from app.schemas.member import AuthUser

logger = logging.getLogger("tasks_api")
router = APIRouter(prefix="/tasks", tags=["Tasks"])


def _can_edit_task(user: AuthUser, task: Task) -> bool:
    """Check if the user can edit the given task."""
    if user.role == "admin":
        return True
    # Members can only edit their own assigned tasks
    return task.assigned_to == user.id


@router.get("", response_model=List[Task])
async def list_tasks(
    status: Optional[str] = Query(None, pattern="^(pending|completed)$"),
    assigned_to: Optional[str] = Query(None),
    authorization: Optional[str] = Header(None),
):
    """Get all tasks, optionally filtered by status or assignee."""
    user = get_current_user(authorization)
    # Members can only see their own tasks (admins see all)
    if user.role != "admin":
        assigned_to = user.id
    return task_store.get_tasks(status=status, assigned_to=assigned_to)


@router.post("", response_model=Task, status_code=201)
async def create_task(
    task_in: TaskCreate,
    authorization: Optional[str] = Header(None),
):
    """Save a confirmed task."""
    user = get_current_user(authorization)
    # Members can only assign to themselves
    if user.role != "admin" and task_in.assigned_to and task_in.assigned_to != user.id:
        raise HTTPException(status_code=403, detail="You can only assign tasks to yourself")
    try:
        return task_store.create_task(task_in)
    except Exception as e:
        logger.error(f"Error creating task: {e}")
        raise HTTPException(status_code=500, detail="Failed to create task.")


@router.get("/{task_id}", response_model=Task)
async def get_single_task(
    task_id: str,
    authorization: Optional[str] = Header(None),
):
    """Retrieve details of a single task."""
    user = get_current_user(authorization)
    task = task_store.get_task(task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found.")
    # Members can only see their own tasks
    if user.role != "admin" and task.assigned_to != user.id:
        raise HTTPException(status_code=403, detail="You can only view your own tasks")
    return task


@router.patch("/{task_id}", response_model=Task)
async def update_task_details(
    task_id: str,
    updates: TaskUpdate,
    authorization: Optional[str] = Header(None),
):
    """Update task details."""
    user = get_current_user(authorization)
    task = task_store.get_task(task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found.")
    if not _can_edit_task(user, task):
        raise HTTPException(status_code=403, detail="You can only edit your own tasks")
    # Members cannot reassign tasks to others
    if user.role != "admin" and updates.assigned_to and updates.assigned_to != user.id:
        raise HTTPException(status_code=403, detail="You can only assign tasks to yourself")
    task = task_store.update_task(task_id, updates)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found.")
    return task


@router.patch("/{task_id}/toggle", response_model=Task)
async def toggle_task_status(
    task_id: str,
    authorization: Optional[str] = Header(None),
):
    """Toggle task status between pending and completed."""
    user = get_current_user(authorization)
    task = task_store.get_task(task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found.")
    if not _can_edit_task(user, task):
        raise HTTPException(status_code=403, detail="You can only toggle your own tasks")
    task = task_store.toggle_task_status(task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found.")
    return task


@router.delete("/{task_id}")
async def delete_task(
    task_id: str,
    authorization: Optional[str] = Header(None),
):
    """Delete a task."""
    user = get_current_user(authorization)
    task = task_store.get_task(task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found.")
    if not _can_edit_task(user, task):
        raise HTTPException(status_code=403, detail="You can only delete your own tasks")
    success = task_store.delete_task(task_id)
    if not success:
        raise HTTPException(status_code=404, detail="Task not found.")
    return {"message": "Task successfully deleted", "id": task_id}
