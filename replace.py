import os
import re

files_to_fix = []
for root, _, files in os.walk('src'):
    for file in files:
        if file.endswith('.tsx') or file.endswith('.ts'):
            files_to_fix.append(os.path.join(root, file))

def fix_file(file_path):
    with open(file_path, 'r') as f:
        content = f.read()

    # remaining colors
    content = re.sub(r'bg-sky-[0-9]{3}/[0-9]{1,2}', 'bg-primary/10', content)
    content = re.sub(r'bg-sky-[0-9]{3}', 'bg-primary/10', content)
    content = re.sub(r'bg-purple-[0-9]{3}/[0-9]{1,2}', 'bg-primary/10', content)
    content = re.sub(r'bg-purple-[0-9]{3}', 'bg-primary/10', content)
    content = re.sub(r'bg-violet-[0-9]{3}/[0-9]{1,2}', 'bg-primary/10', content)
    content = re.sub(r'bg-violet-[0-9]{3}', 'bg-primary/10', content)

    content = re.sub(r'border-sky-[0-9]{3}/[0-9]{1,2}', 'border-primary/30', content)
    content = re.sub(r'border-sky-[0-9]{3}', 'border-primary/30', content)
    content = re.sub(r'border-purple-[0-9]{3}/[0-9]{1,2}', 'border-primary/30', content)
    content = re.sub(r'border-purple-[0-9]{3}', 'border-primary/30', content)
    content = re.sub(r'border-violet-[0-9]{3}/[0-9]{1,2}', 'border-primary/30', content)
    content = re.sub(r'border-violet-[0-9]{3}', 'border-primary/30', content)

    content = re.sub(r'text-sky-[0-9]{3}/[0-9]{1,2}', 'text-primary', content)
    content = re.sub(r'text-sky-[0-9]{3}', 'text-primary', content)
    content = re.sub(r'text-purple-[0-9]{3}/[0-9]{1,2}', 'text-primary', content)
    content = re.sub(r'text-purple-[0-9]{3}', 'text-primary', content)
    content = re.sub(r'text-violet-[0-9]{3}/[0-9]{1,2}', 'text-primary', content)
    content = re.sub(r'text-violet-[0-9]{3}', 'text-primary', content)

    with open(file_path, 'w') as f:
        f.write(content)

for file in files_to_fix:
    fix_file(file)

print("Done")
