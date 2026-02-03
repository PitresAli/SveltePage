import json
import subprocess

# Project ID and API Key
API_KEY = "KQuNWWImRTkhIewqiwRvW7gE"
PROJECT_ID = "prj_6aLMCccGkjuMuI0Q8lLy3YRMLxTb"
REPO_ID = 1143497524 # Correct repoId from project info

payload = {
    "name": "svelte-page",
    "gitSource": {
        "type": "github",
        "repoId": REPO_ID,
        "ref": "New-Project-Page"
    }
}

with open('payload.json', 'w') as f:
    json.dump(payload, f)

cmd = [
    "curl.exe", "-X", "POST",
    "-H", f"Authorization: Bearer {API_KEY}",
    "-H", "Content-Type: application/json",
    "-d", "@payload.json",
    "https://api.vercel.com/v13/deployments"
]

result = subprocess.run(cmd, capture_output=True, text=True)
print(result.stdout)
