from pydantic import SecretStr, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker


class Settings(BaseSettings):
    database_url: str
    jwt_secret: SecretStr
    cookie_secure: bool = False
    demo_mode: bool = False
    ollama_model: str = ""
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    @field_validator("jwt_secret")
    @classmethod
    def check_length(cls, v):
        if len(v.get_secret_value().strip()) < 32:
            raise ValueError(
                "Set JWT_SECRET to a random value with at least 32 characters."
            )
        return v


settings = Settings()
engine = create_engine(settings.database_url, pool_pre_ping=True, hide_parameters=True)
SessionLocal = sessionmaker(engine, expire_on_commit=False)


def db():
    with SessionLocal() as session:
        yield session
