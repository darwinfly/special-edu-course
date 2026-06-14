import pandas as pd
import json

excel_path = r"C:\Users\88693\OneDrive\桌面\2026notebook lm\乙霆\十週主題.xlsx"

xl = pd.ExcelFile(excel_path)
df = xl.parse(xl.sheet_names[0])

# Rename columns if needed
df.columns = ["Week", "Theme", "Details"]

data = []
for index, row in df.iterrows():
    data.append({
        "Week": str(row["Week"]).strip(),
        "Theme": str(row["Theme"]).strip(),
        "Details": str(row["Details"]).strip()
    })

# Write to a JSON file in scratch
output_path = r"C:\Users\88693\.gemini\antigravity-ide\brain\9947329e-d8ef-4626-9683-0b52e8b01fa7\scratch\courses_raw.json"
with open(output_path, "w", encoding="utf-8") as f:
    json.dump(data, f, ensure_ascii=False, indent=2)

print("Parsed successfully. Saved to:", output_path)
