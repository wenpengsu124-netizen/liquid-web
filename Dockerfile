FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1

# Non-root user required by Hugging Face Spaces (and recommended for cloud hosts)
RUN useradd -m -u 1000 user
WORKDIR /app

# Install CPU-only PyTorch first to keep image lean, then web/data deps
RUN pip install --no-cache-dir --index-url https://download.pytorch.org/whl/cpu "torch>=2.2.0" && \
    pip install --no-cache-dir \
        "fastapi>=0.115.0" \
        "uvicorn>=0.30.0" \
        "pydantic>=2.0.0" \
        "numpy>=1.26.0" \
        "pandas>=2.0.0"

COPY --chown=user:user app.py model_runtime.py /app/
COPY --chown=user:user frozen_artifacts /app/frozen_artifacts
COPY --chown=user:user static /app/static

USER user

EXPOSE 7860
CMD ["sh", "-c", "uvicorn app:app --host 0.0.0.0 --port ${PORT:-7860}"]
