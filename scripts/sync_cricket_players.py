"""
Syncs the daily-updated Cricsheet + Hugging Face ball-by-ball cricket dataset
into local player stats files for the target cricket nations and all active &
historical IPL franchises.

Joins through match_players.parquet on (match_id, team, person_name) so players
who share the same display name (e.g. Rashid Khan of Afghanistan vs Nepal)
always receive their exact Cricsheet identifier and ESPNcricinfo key.

Requirements:
    pip install duckdb pandas

Usage:
    python3 scripts/sync_cricket_players.py
"""

from datetime import datetime, timezone
import json
from pathlib import Path
import duckdb
import pandas as pd


OUTPUT_DIR = Path(".data")
CSV_OUTPUT_FILE = OUTPUT_DIR / "cricket_players_25_nations_ipl.csv"
JSON_OUTPUT_FILE = OUTPUT_DIR / "cricket_players_db.json"

DATASET_BASE = "hf://datasets/amarharolikar/ipl-international-cricket-ball-by-ball"
PEOPLE_URL = (
    "https://huggingface.co/datasets/amarharolikar/ipl-international-cricket-ball-by-ball/"
    "resolve/main/people.csv"
)
BALLS_PARQUET_URL = f"{DATASET_BASE}/ball_by_ball.parquet"
MATCH_PLAYERS_PARQUET_URL = f"{DATASET_BASE}/match_players.parquet"

ASIAN_COUNTRIES = {
    "india", "pakistan", "sri lanka", "bangladesh", "afghanistan", "nepal",
    "united arab emirates", "uae", "oman", "hong kong", "hong kong, china",
    "singapore", "malaysia", "thailand", "kuwait", "bahrain", "qatar",
    "saudi arabia", "japan", "china", "uzbekistan", "bhutan", "maldives",
}

QUERY = f"""
WITH target_teams AS (
    SELECT UNNEST([
        -- Top 25 Cricket Nations (note: Afghanistan may be absent upstream)
        'India', 'Australia', 'England', 'South Africa', 'New Zealand',
        'Pakistan', 'Sri Lanka', 'West Indies', 'Bangladesh', 'Afghanistan',
        'Ireland', 'Zimbabwe', 'Netherlands', 'Scotland', 'Namibia',
        'United Arab Emirates', 'Nepal', 'Oman', 'United States of America',
        'Canada', 'Papua New Guinea', 'Hong Kong', 'Uganda', 'Jersey', 'Italy',
        -- All Active & Historical IPL Franchises
        'Mumbai Indians', 'Chennai Super Kings', 'Royal Challengers Bangalore',
        'Royal Challengers Bengaluru', 'Kolkata Knight Riders', 'Delhi Capitals',
        'Delhi Daredevils', 'Rajasthan Royals', 'Sunrisers Hyderabad',
        'Deccan Chargers', 'Punjab Kings', 'Kings XI Punjab',
        'Gujarat Titans', 'Lucknow Super Giants', 'Pune Warriors',
        'Rising Pune Supergiant', 'Rising Pune Supergiants', 'Gujarat Lions',
        'Kochi Tuskers Kerala'
    ]) AS team_name
),
mp AS (
    SELECT match_id, team, person_name, ANY_VALUE(identifier) AS identifier
    FROM '{MATCH_PLAYERS_PARQUET_URL}'
    WHERE team IN (SELECT team_name FROM target_teams)
    GROUP BY match_id, team, person_name
),
filtered_balls AS (
    SELECT
        match_id,
        match_type,
        gender,
        team_type,
        batting_team,
        bowling_team,
        striker,
        bowler,
        runs_off_bat,
        wides,
        noballs,
        wicket_type,
        player_dismissed
    FROM '{BALLS_PARQUET_URL}'
    WHERE batting_team IN (SELECT team_name FROM target_teams)
       OR bowling_team IN (SELECT team_name FROM target_teams)
),
batting AS (
    SELECT
        COALESCE(mp.identifier, b.striker) AS player_key,
        ANY_VALUE(mp.identifier) AS cricsheet_id,
        ANY_VALUE(b.striker) AS player_name,
        b.batting_team AS team,
        b.gender,
        b.team_type,
        COUNT(DISTINCT b.match_id) AS bat_matches,
        SUM(b.runs_off_bat) AS runs,
        COUNT(CASE WHEN b.wides IS NULL OR b.wides = 0 THEN 1 END) AS balls_faced,
        SUM(CASE WHEN b.runs_off_bat = 4 THEN 1 ELSE 0 END) AS fours,
        SUM(CASE WHEN b.runs_off_bat = 6 THEN 1 ELSE 0 END) AS sixes,
        COUNT(CASE WHEN b.player_dismissed = b.striker THEN 1 END) AS dismissals,
        ROUND(
            SUM(b.runs_off_bat) * 100.0 / NULLIF(COUNT(CASE WHEN b.wides IS NULL OR b.wides = 0 THEN 1 END), 0),
            2
        ) AS strike_rate,
        ROUND(
            SUM(b.runs_off_bat) * 1.0 / NULLIF(COUNT(CASE WHEN b.player_dismissed = b.striker THEN 1 END), 0),
            2
        ) AS batting_avg
    FROM filtered_balls b
    LEFT JOIN mp
        ON mp.match_id = b.match_id
       AND mp.team = b.batting_team
       AND mp.person_name = b.striker
    WHERE b.batting_team IN (SELECT team_name FROM target_teams)
    GROUP BY player_key, b.batting_team, b.gender, b.team_type
),
bowling AS (
    SELECT
        COALESCE(mp.identifier, b.bowler) AS player_key,
        ANY_VALUE(mp.identifier) AS cricsheet_id,
        ANY_VALUE(b.bowler) AS player_name,
        b.bowling_team AS team,
        b.gender,
        b.team_type,
        COUNT(DISTINCT b.match_id) AS bowl_matches,
        COUNT(CASE WHEN (b.wides IS NULL OR b.wides = 0) AND (b.noballs IS NULL OR b.noballs = 0) THEN 1 END) AS legal_balls_bowled,
        SUM(b.runs_off_bat + COALESCE(b.wides, 0) + COALESCE(b.noballs, 0)) AS runs_conceded,
        COUNT(CASE WHEN b.wicket_type IN (
            'bowled', 'caught', 'lbw', 'stumped', 'caught and bowled', 'hit wicket'
        ) THEN 1 END) AS wickets,
        ROUND(
            SUM(b.runs_off_bat + COALESCE(b.wides, 0) + COALESCE(b.noballs, 0)) * 6.0 /
            NULLIF(COUNT(CASE WHEN (b.wides IS NULL OR b.wides = 0) AND (b.noballs IS NULL OR b.noballs = 0) THEN 1 END), 0),
            2
        ) AS economy
    FROM filtered_balls b
    LEFT JOIN mp
        ON mp.match_id = b.match_id
       AND mp.team = b.bowling_team
       AND mp.person_name = b.bowler
    WHERE b.bowling_team IN (SELECT team_name FROM target_teams)
    GROUP BY player_key, b.bowling_team, b.gender, b.team_type
),
combined AS (
    SELECT
        COALESCE(b.cricsheet_id, bw.cricsheet_id) AS cricsheet_id,
        COALESCE(b.player_name, bw.player_name) AS player_name,
        COALESCE(b.team, bw.team) AS team,
        COALESCE(b.gender, bw.gender) AS gender,
        COALESCE(b.team_type, bw.team_type) AS team_type,
        GREATEST(COALESCE(b.bat_matches, 0), COALESCE(bw.bowl_matches, 0)) AS matches,
        COALESCE(b.runs, 0) AS runs,
        COALESCE(b.balls_faced, 0) AS balls_faced,
        COALESCE(b.batting_avg, 0.0) AS batting_avg,
        COALESCE(b.strike_rate, 0.0) AS strike_rate,
        COALESCE(b.fours, 0) AS fours,
        COALESCE(b.sixes, 0) AS sixes,
        COALESCE(bw.wickets, 0) AS wickets,
        COALESCE(bw.legal_balls_bowled, 0) AS legal_balls_bowled,
        COALESCE(bw.runs_conceded, 0) AS runs_conceded,
        COALESCE(bw.economy, 0.0) AS economy
    FROM batting b
    FULL OUTER JOIN bowling bw
        ON b.player_key = bw.player_key
       AND b.team = bw.team
       AND b.gender = bw.gender
       AND b.team_type = bw.team_type
)
SELECT
    c.cricsheet_id,
    p.key_cricinfo,
    c.player_name,
    c.team,
    c.gender,
    c.team_type,
    c.matches,
    c.runs,
    c.balls_faced,
    c.batting_avg,
    c.strike_rate,
    c.fours,
    c.sixes,
    c.wickets,
    c.legal_balls_bowled,
    c.runs_conceded,
    c.economy
FROM combined c
LEFT JOIN people p
    ON c.cricsheet_id = p.identifier
ORDER BY c.runs DESC, c.wickets DESC;
"""


def _safe_int(value) -> int:
    if pd.isna(value):
        return 0
    return int(round(float(value)))


def _safe_float(value) -> float:
    if pd.isna(value):
        return 0.0
    return round(float(value), 2)


def main() -> None:
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    con = duckdb.connect()

    print("Fetching Cricsheet people.csv...")
    people_df = pd.read_csv(
        PEOPLE_URL,
        usecols=["identifier", "name", "unique_name", "key_cricinfo"],
        dtype=str,
    )
    con.register("people", people_df)

    print("Querying Hugging Face ball-by-ball & match_players datasets...")
    df = con.execute(QUERY).df()
    df.to_csv(CSV_OUTPUT_FILE, index=False)

    players = []
    for row in df.to_dict(orient="records"):
        team = str(row.get("team") or "").strip()
        team_type = str(row.get("team_type") or "").strip().lower()
        gender = str(row.get("gender") or "").strip().lower()
        league = "IPL" if team_type == "club" else "INTERNATIONAL"
        cid = str(row["cricsheet_id"]).strip() if pd.notna(row.get("cricsheet_id")) else None
        kc = str(row["key_cricinfo"]).strip() if pd.notna(row.get("key_cricinfo")) else None
        players.append({
            "cricsheetId": cid,
            "keyCricinfo": kc,
            "name": str(row.get("player_name") or "").strip(),
            "team": team,
            "gender": gender,
            "teamType": team_type,
            "league": league,
            "isAsian": league == "INTERNATIONAL" and team.lower() in ASIAN_COUNTRIES,
            "matches": _safe_int(row.get("matches")),
            "runs": _safe_int(row.get("runs")),
            "ballsFaced": _safe_int(row.get("balls_faced")),
            "battingAvg": _safe_float(row.get("batting_avg")),
            "strikeRate": _safe_float(row.get("strike_rate")),
            "fours": _safe_int(row.get("fours")),
            "sixes": _safe_int(row.get("sixes")),
            "wickets": _safe_int(row.get("wickets")),
            "legalBallsBowled": _safe_int(row.get("legal_balls_bowled")),
            "runsConceded": _safe_int(row.get("runs_conceded")),
            "economy": _safe_float(row.get("economy")),
        })

    payload = {
        "source": "amarharolikar/ipl-international-cricket-ball-by-ball",
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "rowCount": len(players),
        "players": players,
    }
    with JSON_OUTPUT_FILE.open("w", encoding="utf-8") as fh:
        json.dump(payload, fh, separators=(",", ":"))

    print(f"\nDone! Saved {len(df):,} rows to '{CSV_OUTPUT_FILE}' and '{JSON_OUTPUT_FILE}'.")
    print(df.head(15).to_string(index=False))


if __name__ == "__main__":
    main()
