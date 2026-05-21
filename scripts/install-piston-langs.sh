PISTON_URL="http://localhost:2000"

LANGS=(
  "node:20.11.1"
  "typescript:5.0.3"
  "python:3.10.0"
  "go:1.16.2"
  "java:15.0.2"
  "c++:10.2.0"
  "rust:1.68.2"
  "ruby:3.0.1"
  "php:8.2.3"
)

echo "🚀 Installation des langages sur Piston..."
echo ""

for lang in "${LANGS[@]}"; do
  IFS=':' read -r name version <<< "$lang"
  echo "📦 Installing $name $version..."
  curl -s -X POST "$PISTON_URL/api/v2/packages" \
    -H "Content-Type: application/json" \
    -d "{\"language\":\"$name\",\"version\":\"$version\"}" \
    | head -c 150
  echo ""
  echo ""
done

echo "✅ Done. Runtimes installés :"
curl -s "$PISTON_URL/api/v2/runtimes" | python3 -m json.tool