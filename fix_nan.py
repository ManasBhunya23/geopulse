import json
import re

# Read the file as text
with open('india_states_final.json', 'r') as f:
    content = f.read()

# Replace NaN with null
content = re.sub(r'\bNaN\b', 'null', content)

# Verify it's valid JSON now
data = json.loads(content)

# Save it back
with open('india_states_final.json', 'w') as f:
    json.dump(data, f, indent=2)

print("Done! NaN values replaced with null")