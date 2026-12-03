INSERT INTO gates VALUES ('front', 'Cổng 1'), ('back', 'Cổng 2');
INSERT INTO routes VALUES
    ('R1', 'Bus A', 'bus', 'front'),
    ('R2', 'Bus B', 'bus', 'back'),
    ('ride', 'Xe công nghệ', 'ride', NULL),
    ('walk', 'Đi bộ', 'walk', NULL);

INSERT INTO boarding_windows VALUES
    (1, 'R1', 'HCMUT', 'campus', 'sample-1', 'teaching', '06:30', '06:45'),
    (2, 'R2', 'HCMUT', 'campus', 'sample-1', 'teaching', '06:30', '06:45');
INSERT INTO teaching_weeks VALUES
    ('2026-11-02'), ('2026-11-09'), ('2026-11-16'), ('2026-11-23'),
    ('2026-11-30'), ('2026-12-07'), ('2026-12-14');

-- Canonical observation records from Chapter 4, Section 4.8, Table 4.4
-- Synthetic demonstration dates map Day 1 -> 2026-11-23 and Day 2 -> 2026-11-24
-- Bus A (Gate 1): 8/40 + 7/35 + 9/45 = 24/120 (20%, Medium)
-- Bus B (Gate 2): 2/28 + 2/30 + 1/26 = 5/84 (5.95%, displayed as 6%, Low)
INSERT INTO observations
    (id, window_id, observed_on, departure, attempts, left_behind, condition, stage, submitted_at)
VALUES
    (1, 1, '2026-11-23', '06:36', 40,  8, 'normal', 'published', '2026-11-23T00:00:00+00:00'),
    (2, 1, '2026-11-23', '06:41', 35,  7, 'normal', 'published', '2026-11-23T00:00:00+00:00'),
    (3, 1, '2026-11-24', '06:39', 45,  9, 'normal', 'published', '2026-11-24T00:00:00+00:00'),
    (4, 2, '2026-11-23', '06:42', 28,  2, 'normal', 'published', '2026-11-23T00:00:00+00:00'),
    (5, 2, '2026-11-24', '06:40', 30,  2, 'normal', 'published', '2026-11-24T00:00:00+00:00'),
    (6, 2, '2026-11-24', '06:44', 26,  1, 'normal', 'published', '2026-11-24T00:00:00+00:00'),
    (8, 1, '2026-11-26', '06:43', 38, 10, 'normal', 'pending',   '2026-11-26T00:00:00+00:00');

INSERT INTO data_releases VALUES
    ('MIS-0700-v1', 1, NULL,       '2026-11-27', '2026-12-18', 'HCMUT', 'sample-1', '06:30', '06:45', 'Chương 4 · Bảng 4.2 & Bảng 4.4', '2026-11-27T00:00:00+00:00'),
    ('MIS-0700-v2', NULL, 'priority', '2026-11-27', '2026-12-18', 'HCMUT', 'sample-1', '06:30', '06:45', 'Mục 4.5 · Biến thể 1 (cùng kịp giờ, khác rủi ro)', '2026-11-27T00:00:00+00:00'),
    ('MIS-0700-v3', NULL, 'unknown',  '2026-11-27', '2026-12-18', 'HCMUT', 'sample-1', '06:30', '06:45', 'Mục 4.5 · Biến thể 2 (Bus B thiếu quan sát)', '2026-11-27T00:00:00+00:00'),
    ('MIS-0700-v4', NULL, 'expired',  '2026-11-27', '2026-11-30', 'HCMUT', 'sample-1', '06:30', '06:45', 'Bảng 5.2 · Kiểm thử dữ liệu hết hạn', '2026-11-27T00:00:00+00:00');

INSERT INTO release_routes VALUES
    ('MIS-0700-v1', 'R1',   0,     5, 20, 35, '06:30', '06:45'),
    ('MIS-0700-v1', 'R2',   0,     9, 24, 29, '06:30', '06:45'),
    ('MIS-0700-v1', 'ride', 32000, 2, 19, 24, NULL, NULL),
    ('MIS-0700-v1', 'walk', 0,    40, 40, 45, NULL, NULL);
INSERT INTO release_routes
SELECT d.code, rr.route_id, rr.fare, rr.walk_minutes, rr.earliest_minutes,
       CASE WHEN d.scenario = 'priority' AND rr.route_id = 'R1' THEN 27 ELSE rr.latest_minutes END,
       rr.schedule_start, rr.schedule_end
FROM data_releases AS d CROSS JOIN release_routes AS rr
WHERE d.scenario IS NOT NULL AND rr.release_code = 'MIS-0700-v1';

-- MIS-0700-v3 ('unknown') omits observation 4 so Bus B has only 2 observations on Day 2 (2026-11-24)
INSERT INTO release_observations
SELECT d.code, o.id FROM data_releases AS d CROSS JOIN observations AS o
WHERE o.id <= 6 AND (d.scenario IS NOT 'unknown' OR o.id IN (1, 2, 3, 5, 6));
INSERT INTO active_release VALUES (1, 'MIS-0700-v1');
