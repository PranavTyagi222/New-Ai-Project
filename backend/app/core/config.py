from pydantic_settings import BaseSettings
from pydantic import ConfigDict
from typing import Optional


class Settings(BaseSettings):
    model_config = ConfigDict(env_file=".env", case_sensitive=False)

    groq_api_key: Optional[str] = None
    ai_model_name: str = "llama3-8b-8192"
    secret_key: str = "finwise_dev_secret_change_in_production"
    database_url: str = "sqlite:///./finwise.db"
    algorithm: str = "HS256"
    access_token_expire_minutes: int = 10080  # 7 days


settings = Settings()
