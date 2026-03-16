#!/bin/bash

# Fix all HTML entities in TypeScript/JSX files
echo "Fixing HTML entities in JSX files..."

# Replace &apos; with ' in template literals and JSX text
find . -name "*.tsx" -o -name "*.ts" | while read file; do
  if [[ -f "$file" ]]; then
    # Skip node_modules
    if [[ "$file" == *"node_modules"* ]]; then
      continue
    fi
    
    # Replace &apos; with regular apostrophe in template strings
    sed -i '' "s/&apos;/'/g" "$file"
    
    # Replace &quot; with regular quotes  
    sed -i '' 's/&quot;/"/g' "$file"
    
    # Replace &ldquo; and &rdquo; with regular quotes
    sed -i '' 's/&ldquo;/"/g' "$file"
    sed -i '' 's/&rdquo;/"/g' "$file"
    
    # Replace &lsquo; and &rsquo; with regular apostrophes
    sed -i '' "s/&lsquo;/'/g" "$file"
    sed -i '' "s/&rsquo;/'/g" "$file"
  fi
done

echo "HTML entities fixed."