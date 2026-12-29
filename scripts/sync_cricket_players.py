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


FORMAT_QUERY = f"""
WITH target_teams AS (
    SELECT UNNEST([
        'India', 'Australia', 'England', 'South Africa', 'New Zealand',
        'Pakistan', 'Sri Lanka', 'West Indies', 'Bangladesh', 'Afghanistan',
        'Ireland', 'Zimbabwe', 'Netherlands', 'Scotland', 'Namibia',
        'United Arab Emirates', 'Nepal', 'Oman', 'United States of America',
        'Canada', 'Papua New Guinea', 'Hong Kong', 'Uganda', 'Jersey', 'Italy',
        'Mumbai Indians', 'Chennai Super Kings', 'Royal Challengers Bangalore',
        'Royal Challengers Bengaluru', 'Kolkata Knight Riders', 'Delhi Capitals',
        'Delhi Daredevils', 'Rajasthan Royals', 'Sunrisers Hyderabad',
        'Deccan Chargers', 'Punjab Kings', 'Kings XI Punjab',
        'Gujarat Titans', 'Lucknow Super Giants', 'Pune Warriors',
        'Rising Pune Supergiant', 'Rising Pune Supergiants', 'Gujarat Lions',
        'Kochi Tuskers Kerala'
    ]) AS team_name
),
balls AS (
    SELECT
        match_id,
        UPPER(COALESCE(match_type, '')) AS raw_type,
        team_type,
        batting_team,
        bowling_team,
        striker,
        bowler,
        runs_off_bat,
        wides,
        noballs,
        wicket_type,
        player_dismissed,
        CASE
            WHEN LOWER(team_type) = 'club' THEN 'IPL'
            WHEN UPPER(COALESCE(match_type, '')) IN ('TEST', 'MDM') THEN 'TEST'
            WHEN UPPER(COALESCE(match_type, '')) IN ('ODI', 'ODM') THEN 'ODI'
            WHEN UPPER(COALESCE(match_type, '')) IN ('T20', 'IT20', 'T20I') THEN 'T20I'
            ELSE NULL
        END AS fmt
    FROM '{BALLS_PARQUET_URL}'
    WHERE batting_team IN (SELECT team_name FROM target_teams)
       OR bowling_team IN (SELECT team_name FROM target_teams)
),
bat_inn AS (
    SELECT
        striker AS player_name,
        batting_team AS team,
        fmt,
        match_id,
        SUM(runs_off_bat) AS inn_runs,
        COUNT(CASE WHEN wides IS NULL OR wides = 0 THEN 1 END) AS inn_balls,
        MAX(CASE WHEN player_dismissed = striker THEN 1 ELSE 0 END) AS was_out
    FROM balls
    WHERE fmt IS NOT NULL AND batting_team IN (SELECT team_name FROM target_teams)
    GROUP BY striker, batting_team, fmt, match_id
),
bat_fmt AS (
    SELECT
        player_name,
        team,
        fmt,
        COUNT(DISTINCT match_id) AS bat_matches,
        COUNT(*) AS innings,
        SUM(inn_runs) AS runs,
        SUM(inn_balls) AS balls_faced,
        SUM(CASE WHEN was_out = 0 THEN 1 ELSE 0 END) AS not_outs,
        SUM(CASE WHEN inn_runs >= 50 AND inn_runs < 100 THEN 1 ELSE 0 END) AS fifties,
        SUM(CASE WHEN inn_runs >= 100 THEN 1 ELSE 0 END) AS hundreds,
        ROUND(SUM(inn_runs) * 1.0 / NULLIF(SUM(was_out), 0), 2) AS batting_avg,
        ROUND(SUM(inn_runs) * 100.0 / NULLIF(SUM(inn_balls), 0), 2) AS strike_rate,
        ROUND(SUM(inn_runs) * 1.0 / NULLIF(COUNT(*), 0), 2) AS runs_per_innings,
        ROUND(COALESCE(STDDEV_POP(inn_runs), 20.0), 2) AS inn_stddev
    FROM bat_inn
    GROUP BY player_name, team, fmt
),
bowl_inn AS (
    SELECT
        bowler AS player_name,
        bowling_team AS team,
        fmt,
        match_id,
        COUNT(CASE WHEN (wides IS NULL OR wides = 0) AND (noballs IS NULL OR noballs = 0) THEN 1 END) AS legal_balls,
        SUM(runs_off_bat + COALESCE(wides, 0) + COALESCE(noballs, 0)) AS runs_conceded,
        COUNT(CASE WHEN wicket_type IN ('bowled', 'caught', 'lbw', 'stumped', 'caught and bowled', 'hit wicket') THEN 1 END) AS wkts
    FROM balls
    WHERE fmt IS NOT NULL AND bowling_team IN (SELECT team_name FROM target_teams)
    GROUP BY bowler, bowling_team, fmt, match_id
),
bowl_fmt AS (
    SELECT
        player_name,
        team,
        fmt,
        COUNT(DISTINCT match_id) AS bowl_matches,
        SUM(legal_balls) AS legal_balls_bowled,
        ROUND(SUM(legal_balls) / 6.0, 1) AS overs_bowled,
        SUM(runs_conceded) AS runs_conceded,
        SUM(wkts) AS wickets,
        SUM(CASE WHEN wkts = 4 THEN 1 ELSE 0 END) AS four_wickets,
        SUM(CASE WHEN wkts >= 5 THEN 1 ELSE 0 END) AS five_wickets,
        ROUND(SUM(runs_conceded) * 1.0 / NULLIF(SUM(wkts), 0), 2) AS bowling_avg,
        ROUND(SUM(runs_conceded) * 6.0 / NULLIF(SUM(legal_balls), 0), 2) AS economy,
        ROUND(SUM(legal_balls) * 1.0 / NULLIF(SUM(wkts), 0), 2) AS bowling_sr,
        ROUND(SUM(wkts) * 1.0 / NULLIF(COUNT(DISTINCT match_id), 0), 2) AS wickets_per_match
    FROM bowl_inn
    GROUP BY player_name, team, fmt
)
SELECT
    COALESCE(b.player_name, bw.player_name) AS player_name,
    COALESCE(b.team, bw.team) AS team,
    COALESCE(b.fmt, bw.fmt) AS fmt,
    GREATEST(COALESCE(b.bat_matches, 0), COALESCE(bw.bowl_matches, 0)) AS matches,
    COALESCE(b.innings, 0) AS innings,
    COALESCE(b.runs, 0) AS runs,
    COALESCE(b.balls_faced, 0) AS balls_faced,
    COALESCE(b.not_outs, 0) AS not_outs,
    COALESCE(b.fifties, 0) AS fifties,
    COALESCE(b.hundreds, 0) AS hundreds,
    COALESCE(b.batting_avg, 0.0) AS batting_avg,
    COALESCE(b.strike_rate, 0.0) AS strike_rate,
    COALESCE(b.runs_per_innings, 0.0) AS runs_per_innings,
    COALESCE(b.inn_stddev, 20.0) AS inn_stddev,
    COALESCE(bw.overs_bowled, 0.0) AS overs_bowled,
    COALESCE(bw.legal_balls_bowled, 0) AS legal_balls_bowled,
    COALESCE(bw.runs_conceded, 0) AS runs_conceded,
    COALESCE(bw.wickets, 0) AS wickets,
    COALESCE(bw.four_wickets, 0) AS four_wickets,
    COALESCE(bw.five_wickets, 0) AS five_wickets,
    COALESCE(bw.bowling_avg, 0.0) AS bowling_avg,
    COALESCE(bw.economy, 0.0) AS economy,
    COALESCE(bw.bowling_sr, 0.0) AS bowling_sr,
    COALESCE(bw.wickets_per_match, 0.0) AS wickets_per_match
FROM bat_fmt b
FULL OUTER JOIN bowl_fmt bw
    ON b.player_name = bw.player_name
   AND b.team = bw.team
   AND b.fmt = bw.fmt;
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

    print("Computing per-format TEST/ODI/T20I/IPL statistics...")
    fmt_df = con.execute(FORMAT_QUERY).df()
    fmt_map: dict[tuple[str, str], dict[str, dict]] = {}
    for row in fmt_df.to_dict(orient="records"):
        pname = str(row.get("player_name") or "").strip().lower()
        team = str(row.get("team") or "").strip().lower()
        fmt = str(row.get("fmt") or "").strip().upper()
        if not pname or fmt not in ("TEST", "ODI", "T20I", "IPL"):
            continue
        rpi = _safe_float(row.get("runs_per_innings"))
        stddev = _safe_float(row.get("inn_stddev"))
        cv = stddev / max(1.0, rpi)
        consistency = round(max(10.0, min(99.0, 100.0 - cv * 40.0)), 1)
        matches = _safe_int(row.get("matches"))
        innings = _safe_int(row.get("innings"))
        recent_form = round(
            max(15.0, min(99.0, 45.0 + min(35.0, rpi * 0.6) + min(15.0, _safe_float(row.get("wickets_per_match")) * 5.0))),
            1,
        )
        fmt_map.setdefault((pname, team), {})[fmt] = {
            "format": fmt,
            "matches": matches,
            "innings": innings,
            "runs": _safe_int(row.get("runs")),
            "ballsFaced": _safe_int(row.get("balls_faced")),
            "notOuts": _safe_int(row.get("not_outs")),
            "battingAvg": _safe_float(row.get("batting_avg")),
            "strikeRate": _safe_float(row.get("strike_rate")),
            "runsPerInnings": rpi,
            "consistencyScore": consistency,
            "fifties": _safe_int(row.get("fifties")),
            "hundreds": _safe_int(row.get("hundreds")),
            "oversBowled": _safe_float(row.get("overs_bowled")),
            "legalBallsBowled": _safe_int(row.get("legal_balls_bowled")),
            "wickets": _safe_int(row.get("wickets")),
            "runsConceded": _safe_int(row.get("runs_conceded")),
            "bowlingAvg": _safe_float(row.get("bowling_avg")),
            "economy": _safe_float(row.get("economy")),
            "bowlingStrikeRate": _safe_float(row.get("bowling_sr")),
            "wicketsPerMatch": _safe_float(row.get("wickets_per_match")),
            "fourWickets": _safe_int(row.get("four_wickets")),
            "fiveWickets": _safe_int(row.get("five_wickets")),
            "catches": 0,
            "stumpings": 0,
            "runOuts": 0,
            "dismissalsPerInnings": 0.0,
            "fieldingScore": 50.0,
            "wkEfficiencyScore": 50.0,
            "recentFormScore": recent_form,
            "yearsActive": max(1, min(18, round(matches / 10))),
        }

    players = []
    for row in df.to_dict(orient="records"):
        team = str(row.get("team") or "").strip()
        team_type = str(row.get("team_type") or "").strip().lower()
        gender = str(row.get("gender") or "").strip().lower()
        league = "IPL" if team_type == "club" else "INTERNATIONAL"
        cid = str(row["cricsheet_id"]).strip() if pd.notna(row.get("cricsheet_id")) else None
        kc = str(row["key_cricinfo"]).strip() if pd.notna(row.get("key_cricinfo")) else None
        pname = str(row.get("player_name") or "").strip()
        players.append({
            "cricsheetId": cid,
            "keyCricinfo": kc,
            "name": pname,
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
            "formatStats": fmt_map.get((pname.lower(), team.lower()), {}),
        })

    payload = {
        "source": "amarharolikar/ipl-international-cricket-ball-by-ball",
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "rowCount": len(players),
        "players": players,
    }
    with JSON_OUTPUT_FILE.open("w", encoding="utf-8") as fh:
        json.dump(payload, fh, separators=(",", ":"))

    print(f"\nDone! Saved {len(df):,} rows (with formatStats) to '{CSV_OUTPUT_FILE}' and '{JSON_OUTPUT_FILE}'.")
    print(df.head(15).to_string(index=False))


if __name__ == "__main__":
    main()
