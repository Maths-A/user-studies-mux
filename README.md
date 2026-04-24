# User Study Multiplexer

User Study Multiplexer is a code-based launcher and proxy for software user studies.  
Admins define study codes and software profiles in the dashboard, generate participant access codes, and each launch creates an isolated instance with the configured parameters.

## What It Does

- Launch sessions from participant access codes.
- Map each study to a selected software profile.
- Pass study parameters into launch command templates.
- Generate unique participant codes and track usage.
- Monitor, open, and stop running instances from admin.
- Use a guided "New Study" form in admin to insert study entries without manual JSON editing.
- Use a live schema/help panel in admin to inspect supported fields and template variables.
- Keep process isolation and optional Docker/Cloud Run support for built-in Software runtime.

## Runtime Model

The dashboard manages two JSON documents:

1. `access-codes.json` (study definitions)
2. `software-config.json` (software profiles)

Each study can reference a software profile and optional parameters:

```json
{
  "study-alpha": {
    "name": "Alpha usability run",
    "software": "my-web-app",
    "parameters": {
      "mode": "expert",
      "region": "us-west"
    }
  }
}
```

Each software profile defines how to launch:

```json
{
  "my-web-app": {
    "name": "Custom Web App",
    "runtime": "generic-process",
    "command": ["npm", "run", "start", "--", "--port", "{{port}}", "--mode", "{{param.mode}}"],
    "environment": {
      "APP_REGION": "{{param.region}}"
    },
    "public_url_path": "/",
    "healthcheck_path": "/health",
    "ready_timeout_seconds": 30
  }
}
```

Template variables available in software commands/env include:

- `{{port}}`, `{{bind_host}}`
- `{{instance_id}}`, `{{instance_dir}}`, `{{workspace_dir}}`
- `{{launch_code}}`, `{{study_code}}`
- `{{param.<key>}}` for study parameters

Built-in `mux` runtime remains available for compatibility.

## Project Structure

- `src/app.py`: main multiplexer backend (launch orchestration, admin APIs, proxying).
- `src/instance_entrypoint.py`: container entrypoint for Software runtime.
- `src/templates/`: admin/user HTML.
- `src/static/js/`: dashboard and participant page logic.
- `src/static/css/`: UI styles.

## Local Run

1. Create and activate environment.

```bash
python -m venv .venv
source .venv/bin/activate
```

2. Install dependencies.

```bash
pip install -r requirements.txt
```

3. Set admin password.

```bash
export MUX_ADMIN_PASSWORD="change-this-password"
```

4. Start.

```bash
python src/app.py
```

5. Open:

- User page: `http://127.0.0.1:5050/`
- Admin page: `http://127.0.0.1:5050/admin`

## Environment Variables

- `MUX_ADMIN_PASSWORD`: required admin password.
- `MUX_HOST`, `MUX_PORT`: mux bind host/port.
- `MUX_INSTANCE_BACKEND`: `process`, `docker`, or `cloud-run`.
- `MUX_INSTANCE_IMAGE`: required for container backends.
- `MUX_CLOUD_RUN_PROJECT`, `MUX_CLOUD_RUN_REGION`: Cloud Run settings.
- `MUX_ACCESS_CODE_GCS_BUCKET`, `MUX_ACCESS_CODE_GCS_PREFIX`: optional remote storage for study/software/generated-code JSON.

## Notes

- `generic-process` runtime currently targets process backend.
- Container backends are fully supported for the built-in `mux` runtime.
