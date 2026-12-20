import datetime
import importlib
from pathlib import Path
from types import SimpleNamespace

import gpxpy.gpx
import polyline
import pytest
import svgwrite
from lxml import etree


@pytest.fixture
def modules(monkeypatch):
    monkeypatch.syspath_prepend(str(Path(__file__).parent / "run_page"))
    return (
        importlib.import_module("gpxtrackposter.track"),
        importlib.import_module("gpxtrackposter.grid_drawer"),
        importlib.import_module("polyline_processor"),
    )


def test_gpx_import_preserves_out_and_back_before_privacy_filter(modules, monkeypatch):
    track_module, _, processor = modules
    points = [
        (30.0, 120.0),
        (30.0001, 120.0),
        (30.002, 120.0),
        (30.004, 120.0),
        (30.002, 120.0),
        (30.0002, 120.0),
        (30.0001, 120.0),
    ]
    gpx = gpxpy.gpx.GPX()
    segment = gpxpy.gpx.GPXTrackSegment()
    start = datetime.datetime(2025, 1, 1, tzinfo=datetime.timezone.utc)
    segment.points = [
        gpxpy.gpx.GPXTrackPoint(lat, lon, time=start + datetime.timedelta(seconds=i))
        for i, (lat, lon) in enumerate(points)
    ]
    gpx_track = gpxpy.gpx.GPXTrack()
    gpx_track.segments = [segment]
    gpx.tracks = [gpx_track]
    track = track_module.Track()
    track._load_gpx_data(gpx)

    assert polyline.decode(track.polyline_str) == points
    assert len(track.polylines[0]) == len(points)
    monkeypatch.setattr(processor, "IGNORE_START_END_RANGE", 0.005)
    monkeypatch.setattr(processor, "IGNORE_POLYLINE", [])
    assert polyline.decode(processor.filter_out(track.polyline_str)) == points[1:-1]


def test_gps_gap_does_not_create_a_straight_line(modules):
    track_module, _, _ = modules
    points = [(30.0, 120.0), (30.0001, 120.0), (30.01, 120.0), (30.0101, 120.0)]
    activity = SimpleNamespace(
        run_id=1,
        start_date_local="2025-01-01 10:00:00",
        elapsed_time=datetime.timedelta(minutes=30),
        moving_time=datetime.timedelta(minutes=20),
        distance=1000,
        summary_polyline=polyline.encode(points),
        type="Run",
        subtype="",
        average_speed=1,
    )
    track = track_module.Track()
    track.load_from_db(activity)
    assert [len(segment) for segment in track.polylines] == [2, 2]


def test_gpx_import_keeps_indoor_activity_without_route(modules):
    track_module, _, _ = modules
    gpx = gpxpy.gpx.GPX()
    for key, value in (
        ("start_time", "2025-01-01T10:00:00+00:00"),
        ("end_time", "2025-01-01T11:00:00+00:00"),
        ("distance", "5000"),
    ):
        element = etree.Element(key)
        element.text = value
        gpx.extensions.append(element)
    track = track_module.Track()
    track._load_gpx_data(gpx)
    assert track.length == 5000
    assert track.polyline_str == ""
    assert track.polylines == []


@pytest.mark.parametrize(
    ("distance", "expected"),
    [(3000, "blue"), (4999, "blue"), (5000, "yellow"), (9999, "yellow"), (10000, "red")],
)
def test_grid_distance_color_boundaries(modules, monkeypatch, distance, expected):
    _, grid, _ = modules
    monkeypatch.setattr(grid, "project", lambda *args: [[(0, 0), (1, 1)]])
    poster = SimpleNamespace(
        m2u=lambda meters: meters / 1000,
        u=lambda: "km",
        special_distance={"special_distance": 5, "special_distance2": 10},
        colors={"track": "blue", "special": "yellow", "special2": "red"},
    )
    track = SimpleNamespace(
        length=distance,
        start_time_local="2025-01-01",
        bbox=lambda: None,
        polylines=[],
        run_id=1,
    )
    drawing = svgwrite.Drawing()
    grid.GridDrawer(poster)._draw_track(drawing, track, None, None)
    assert drawing.elements[-1].attribs["stroke"] == expected
