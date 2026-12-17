# syntax=docker/dockerfile:1.7
FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /app/services/ai
COPY services/ai/requirements.txt ./requirements.txt
RUN --mount=type=cache,id=pip-cache,target=/root/.cache/pip \
    pip install --prefer-binary -r requirements.txt \
    && useradd --create-home --uid 10001 ai
COPY --chown=ai:ai services/ai/app ./app
USER ai
EXPOSE 8001
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8001"]
