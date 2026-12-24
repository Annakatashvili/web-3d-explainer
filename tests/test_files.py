"""Checks that need no browser: python3 -m unittest discover tests"""
import json
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SKILL = ROOT / "skills" / "web-3d-explainer"
EXPLAINER = SKILL / "assets" / "explainer"
IMPORT = re.compile(r"""(?:^|[;}\s])(?:import|export)\b[^'"();]*?from\s*["']([^"']+)["']|^\s*import\s*["']([^"']+)["']""", re.M)
COMMENT = re.compile(r"/\*.*?\*/", re.S)


class Files(unittest.TestCase):
    def test_every_import_points_to_a_file_that_exists(self):
        seen = 0
        for file in EXPLAINER.rglob("*.js"):
            for match in IMPORT.finditer(COMMENT.sub("", file.read_text())):
                target = match[1] or match[2]
                seen += 1
                self.assertTrue(target.startswith("."), f"{file.name} imports {target}, which a browser cannot find")
                self.assertTrue((file.parent / target).is_file(), f"{file.name} imports the missing file {target}")
        self.assertGreater(seen, 20)

    def test_loader_lists_every_file_it_should_fetch(self):
        listed = re.search(r"const files = \[(.*?)\]", (EXPLAINER / "load.js").read_text(), re.S)[1]
        needed, todo = set(), [EXPLAINER / "stage.js", EXPLAINER / "shapes.js"]
        while todo:
            file = todo.pop().resolve()
            name = file.relative_to(EXPLAINER.resolve()).as_posix()
            if name not in needed:
                needed.add(name)
                todo += [file.parent / (m[1] or m[2]) for m in IMPORT.finditer(COMMENT.sub("", file.read_text()))]
        self.assertEqual(sorted(re.findall(r"'([^']+)'", listed)), sorted(needed))

    def test_no_outside_servers(self):
        for file in [*EXPLAINER.glob("*.*"), *(EXPLAINER / "models").iterdir(), *(EXPLAINER / "lib").iterdir()]:
            self.assertNotIn("http", file.read_text(), file.name)

    def test_every_model_has_a_complete_snippet(self):
        models = {file.stem for file in (EXPLAINER / "models").glob("*.js")}
        snippets = {file.stem for file in (SKILL / "assets" / "snippets").glob("*.html")}
        self.assertEqual(models, snippets)
        for name in models:
            html = (SKILL / "assets" / "snippets" / f"{name}.html").read_text()
            for needed in (f'data-explainer="{name}"', "data-idle=", "data-missing=", "data-label=", "data-still", "data-mount", "data-status"):
                self.assertIn(needed, html, name)
            still = html.split("</svg>")[0]
            for colour in re.findall(r"--part: (#\w+)", html):
                self.assertIn(colour, still, f"{name}: the still drawing misses {colour}")

    def test_skill_and_plugin_agree(self):
        header = (SKILL / "SKILL.md").read_text().split("---")[1]
        name = re.search(r"^name: (.+)$", header, re.M)[1]
        description = re.search(r"^description: (.+)$", header, re.M)[1]
        plugin = json.loads((ROOT / ".claude-plugin" / "plugin.json").read_text())
        market = json.loads((ROOT / ".claude-plugin" / "marketplace.json").read_text())
        self.assertEqual({name}, {SKILL.name, plugin["name"], market["plugins"][0]["name"]})
        self.assertLessEqual(len(description), 1024)
        self.assertNotIn(": ", description)  # would break the YAML header

    def test_licences_are_included(self):
        for library in ("react", "three"):
            self.assertIn("MIT", (EXPLAINER / "vendor" / f"LICENSE-{library}.txt").read_text())


if __name__ == "__main__":
    unittest.main()
