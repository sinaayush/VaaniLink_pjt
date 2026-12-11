import os
from typing import List
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    PROJECT_NAME: str = "VaaniLink AI API"
    VERSION: str = "3.0.0"
    API_V1_STR: str = "/api"

    # API Keys (Groq handles both STT and LLM parsing)
    GROQ_API_KEY: str = ""

    # AI provider selection: "groq" (see app/services/ai/ for others)
    AI_PROVIDER: str = "groq"

    # Groq LLM model for task extraction
    GROQ_MODEL: str = "openai/gpt-oss-20b"

    # Default Timezone for resolving relative words (e.g. "kal", "tomorrow")
    DEFAULT_TIMEZONE: str = "Asia/Kolkata"

    # Allowed CORS Origins
    CORS_ORIGINS: List[str] = [
        "http://localhost:5173",
        "http://localhost:3000",
        "http://127.0.0.1:5173",
        "http://127.0.0.1:3000",
    ]

    # SQLite Database
    DATABASE_PATH: str = "tasks.db"

    # DynamoDB table names
    DYNAMODB_TABLE: str = "vaanilink-tasks"
    DYNAMODB_MEMBERS_TABLE: str = "vaanilink-members"

    class Config:
        env_file = ".env"
        extra = "ignore"


settings = Settings()
