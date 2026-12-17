import re

SKILL_ALIASES = {
    "express": ("expressjs", "express.js"),
    "graphql": ("gql",),
    "javascript": ("ecmascript",),
    "kubernetes": ("k8s",),
    "nestjs": ("nest.js",),
    "node.js": ("nodejs",),
    "postgresql": ("postgres", "psql"),
    "react": ("react.js", "reactjs"),
    "rest api": ("rest apis", "restful api", "restful apis"),
    "tailwind css": ("tailwind", "tailwindcss"),
}
CANONICAL_NAMES = {alias: name for name, aliases in SKILL_ALIASES.items() for alias in aliases}


def normalize_skill(skill: str) -> str:
    label = re.sub(r"\s+", " ", skill.strip().lower())
    return CANONICAL_NAMES.get(label, label)
