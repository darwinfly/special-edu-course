import pandas as pd
import json
import sys

excel_path = r"C:\Users\88693\OneDrive\桌面\2026notebook lm\乙霆\十週主題.xlsx"

try:
    xl = pd.ExcelFile(excel_path)
    print("Sheets:", xl.sheet_names)
    
    for sheet_name in xl.sheet_names:
        print(f"\n--- Sheet: {sheet_name} ---")
        df = xl.parse(sheet_name)
        print(df.head(20).to_string())
except Exception as e:
    print("Error:", e, file=sys.stderr)
