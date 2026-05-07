from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    brasilio_token: str = ""

    class Config:
        env_file = ".env"


settings = Settings()
