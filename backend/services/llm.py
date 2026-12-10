"""The seam for a language model. No provider is implemented, so ask_llm() always returns None.

It is deliberately not called by the chatbot pipeline. Whoever adds a provider must keep the red-flag
and refusal steps in front of it.
"""

import os
from pathlib import Path

ENV_FILE = Path(__file__).resolve().parents[2] / ".env"
PROVIDERS: dict = {}  # name -> function(prompt) returning text


def llm_provider(env_file: Path = ENV_FILE) -> str | None:
    """LLM_PROVIDER from the environment, or else from .env."""
    value = os.environ.get("LLM_PROVIDER")
    if value is None and env_file.is_file():
        for line in env_file.read_text(encoding="utf-8").splitlines():
            name, separator, rest = line.partition("=")
            if separator and name.strip() == "LLM_PROVIDER":
                value = rest.strip().strip("\"'")
    return value or None


def ask_llm(prompt: str) -> str | None:
    provider = PROVIDERS.get(llm_provider())
    return provider(prompt) if provider else None
