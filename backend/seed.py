"""Two catalogs.

Real: 11 programs at 7 universities, from data/real_programs.json. Costs come from the universities'
own pages. Salaries are national figures for the occupation, because none of them is program-level.

Illustrative: 50 invented universities, 4 programs each (200 in total).

The universities are fictional on purpose. Made-up tuition and salaries next to a real university's
name would mislead, even with a demo label. The generator is seeded, so every run gives the same catalog.
More real programs come in through the admin import.
"""

import asyncio
import json
import random
from pathlib import Path
from uuid import NAMESPACE_URL, uuid5

from lib.db import db, ensure_indexes
from models.catalog import UNRANKED, MetaBlock, Program, University

# name, city, state, type, cost-of-living factor. Cities are real; universities are not.
UNIVERSITIES = [
    ("Pacific Crest Institute of Technology", "San Jose", "California", "private", 1.45), ("Harborline University", "Boston", "Massachusetts", "private", 1.4),
    ("Hudson Meridian University", "New York", "New York", "private", 1.5), ("Lakeshore Institute of Science", "Chicago", "Illinois", "private", 1.15),
    ("Cascade Polytechnic University", "Seattle", "Washington", "public", 1.3), ("Three Rivers Technical University", "Pittsburgh", "Pennsylvania", "private", 0.95),
    ("Lone Star Institute of Engineering", "Austin", "Texas", "public", 1.1), ("Peachtree Technological University", "Atlanta", "Georgia", "public", 1.05),
    ("Golden Bay University", "San Francisco", "California", "private", 1.55), ("Research Triangle Polytechnic", "Raleigh", "North Carolina", "public", 1.0),
    ("Great Lakes State University", "Ann Arbor", "Michigan", "public", 1.0), ("Front Range University", "Boulder", "Colorado", "public", 1.15),
    ("Chesapeake Institute of Technology", "Baltimore", "Maryland", "private", 1.05), ("Potomac Valley University", "Arlington", "Virginia", "private", 1.25),
    ("Mesa Verde Technical University", "San Diego", "California", "public", 1.4), ("Prairie Gateway University", "Urbana", "Illinois", "public", 0.85),
    ("North Star University", "Minneapolis", "Minnesota", "public", 1.0), ("Badger Plains University", "Madison", "Wisconsin", "public", 0.95),
    ("Sonoran State University", "Phoenix", "Arizona", "public", 0.98), ("Garden State Polytechnic", "Newark", "New Jersey", "public", 1.2),
    ("Keystone Valley University", "Philadelphia", "Pennsylvania", "private", 1.08), ("Biscayne Bay University", "Miami", "Florida", "private", 1.2),
    ("Wasatch Institute of Technology", "Salt Lake City", "Utah", "public", 0.95), ("Columbia Gorge University", "Portland", "Oregon", "public", 1.1),
    ("Buckeye Central University", "Columbus", "Ohio", "public", 0.9), ("Hoosier Technical University", "Lafayette", "Indiana", "public", 0.82),
    ("Trinity Plains University", "Dallas", "Texas", "private", 1.02), ("Bayou City Institute", "Houston", "Texas", "public", 0.98),
    ("Empire Valley University", "Buffalo", "New York", "public", 0.88), ("Long Island Technical University", "Stony Brook", "New York", "public", 1.2),
    ("Cumberland University of Science", "Nashville", "Tennessee", "private", 1.02), ("Gateway Arch University", "St. Louis", "Missouri", "private", 0.88),
    ("Sunshine Coast State University", "Tampa", "Florida", "public", 1.0), ("Capital District Polytechnic", "Troy", "New York", "private", 0.9),
    ("Blue Ridge Technical University", "Blacksburg", "Virginia", "public", 0.85), ("Orange Grove University", "Irvine", "California", "public", 1.35),
    ("High Desert University", "Albuquerque", "New Mexico", "public", 0.85), ("Iowa Plains Institute", "Ames", "Iowa", "public", 0.8),
    ("Narragansett University", "Providence", "Rhode Island", "private", 1.1), ("Palmetto State Polytechnic", "Clemson", "South Carolina", "public", 0.85),
    ("Cuyahoga Institute of Technology", "Cleveland", "Ohio", "private", 0.87), ("Motor City University", "Detroit", "Michigan", "public", 0.88),
    ("Sacramento Delta University", "Sacramento", "California", "public", 1.15), ("Silver State University", "Las Vegas", "Nevada", "public", 0.98),
    ("Rocky Summit University", "Denver", "Colorado", "public", 1.15), ("Nutmeg Valley University", "Hartford", "Connecticut", "private", 1.05),
    ("Flint Hills University", "Manhattan", "Kansas", "public", 0.78), ("Ozark Highlands University", "Fayetteville", "Arkansas", "public", 0.8),
    ("Alamo Technical University", "San Antonio", "Texas", "public", 0.9), ("Granite Coast University", "Durham", "New Hampshire", "public", 1.0),
]
# field, program name, duration in months, tuition factor, typical starting salary
FIELDS = [
    ("Computer Science", "Computer Science", 20, 1.05, 118_000), ("Data Science", "Data Science", 18, 1.0, 110_000),
    ("Artificial Intelligence", "Artificial Intelligence", 20, 1.1, 122_000), ("Cybersecurity", "Cybersecurity", 18, 0.95, 106_000),
    ("Electrical Engineering", "Electrical and Computer Engineering", 21, 1.0, 108_000), ("Mechanical Engineering", "Mechanical Engineering", 21, 0.95, 92_000),
    ("Business Analytics", "Business Analytics", 12, 1.0, 94_000), ("Information Systems", "Information Systems", 16, 0.95, 98_000),
    ("Bioinformatics", "Bioinformatics", 20, 0.95, 90_000), ("Robotics", "Robotics", 21, 1.1, 112_000),
]


def build_catalog() -> tuple[list[dict], list[dict]]:
    rng = random.Random(2026)
    universities, programs = [], []
    for i, (name, city, state, kind, cost) in enumerate(UNIVERSITIES):
        strength = 1 - i / len(UNIVERSITIES)  # 1 at the top of the demo ranking, near 0 at the bottom
        uni = University(
            id=str(uuid5(NAMESPACE_URL, f"degreeos-demo/{name}")), name=name, city=city, state=state, type=kind, ranking=i + 1,
            acceptance_rate=round(min(0.85, 0.12 + (1 - strength) * 0.6 + rng.uniform(0, 0.08)), 2),
        )
        universities.append({**uni.model_dump(), "key": f"{name}|{city}".lower()})
        base = (58_000 if kind == "private" else 38_000) + 16_000 * strength
        for field, title, months, factor, salary in [FIELDS[0], *rng.sample(FIELDS[1:], 3)]:
            program = Program(
                id=str(uuid5(NAMESPACE_URL, f"degreeos-demo/{name}/{title}")), university_id=uni.id, university_name=name, city=city, state=state,
                uni_type=kind, ranking=uni.ranking, name=f"MS {title}", field=field, duration_months=months,
                tuition_total_usd=round(base * factor * rng.uniform(0.93, 1.07) * (0.7 + 0.3 * months / 20), -2),
                living_monthly_usd=round(1_550 * cost * rng.uniform(0.96, 1.04), -1),
                avg_starting_salary_usd=round(salary * (0.84 + 0.24 * strength) * (0.94 + 0.08 * cost) * rng.uniform(0.96, 1.04), -2),
                placement_rate=round(0.74 + 0.19 * strength + rng.uniform(-0.02, 0.03), 2),
            )
            programs.append({**program.model_dump(), "key": f"{uni.id}|{program.name}".lower()})
    return universities, programs


def build_real() -> tuple[list[dict], list[dict]]:
    data = json.loads((Path(__file__).parent / "data" / "real_programs.json").read_text(encoding="utf-8"))
    year, universities, programs, by_code = data["intake"], [], [], {}
    for u in data["universities"]:
        uni = University(
            id=str(uuid5(NAMESPACE_URL, f"degreeos-real/{u['code']}")), name=u["name"], city=u["city"], state=u["state"], type=u["type"], ranking=UNRANKED,
            meta=MetaBlock(source=f"{u['name']} website, checked {data['checked']}", academic_year=year, verification="sourced"),
        )
        by_code[u["code"]] = uni
        universities.append({**uni.model_dump(), "key": f"{uni.name}|{uni.city}".lower()})
    for p in data["programs"]:
        uni = by_code[p["university"]]
        rate = "Uses the tuition already published for 2027-28." if year in p["published_tuition_years"] else "Tuition is the published 2026-27 rate, raised 4% a year to the years you would study."
        notes = [f"{rate} Mandatory fees are included."]
        if p["estimated"]:
            notes.append(f"The university does not publish {', '.join(p['estimated'])} costs separately. We used the median of the other universities.")
        if p["caveat"]:
            notes.append(p["caveat"])
        program = Program(
            id=str(uuid5(NAMESPACE_URL, f"degreeos-real/{p['code']}")), university_id=uni.id, university_name=uni.name, city=uni.city, state=uni.state, uni_type=uni.type,
            ranking=UNRANKED, name=p["name"], field=p["field"], duration_months=p["duration_months"], tuition_total_usd=p["tuition_total_usd"], living_monthly_usd=p["living_monthly_usd"],
            health_insurance_annual_usd=p["health_insurance_annual_usd"], avg_starting_salary_usd=p["salary_usd"],
            salary_note=f"National 25th-percentile pay for {p['occupation']}s at every experience level, May 2025. It is not this university's graduate salary.",
            notes=notes, sources=p["sources"], meta=uni.meta,
        )
        programs.append({**program.model_dump(), "key": f"{uni.id}|{program.name}".lower()})
    return universities, programs


async def seed_catalog() -> bool:
    """Add each catalog that is missing. Existing records are never touched."""
    added = False
    for universities, programs in (build_real(), build_catalog()):
        if await db.universities.find_one({"$or": [{"id": universities[0]["id"]}, {"key": universities[0]["key"]}]}):
            continue
        await db.universities.insert_many(universities)
        await db.programs.insert_many(programs)
        added = True
    return added


if __name__ == "__main__":

    async def main():
        await ensure_indexes()
        print("Catalog loaded" if await seed_catalog() else "Catalog already present")

    asyncio.run(main())
