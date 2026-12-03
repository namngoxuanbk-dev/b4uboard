
(() => {
  'use strict';

  function content(english) {
    const t = (vi, en) => english ? en : vi;
    return {
      primary: [
        {
          label: t('Thu thập đầu vào', 'Inbound logistics'),
          framework: 'Inbound logistics',
          body: t('Ghép lịch, giá, lối đi bộ và số đếm lên xe theo đúng cổng, tuyến, chiều và khung giờ.',
            'Match schedules, fares, walking paths and boarding counts to the right gate, route, direction and window.'),
          action: 'observer', cta: t('Nhập quan sát', 'Enter an observation'),
        },
        {
          label: t('Kiểm tra và xử lý', 'Operations'),
          framework: 'Operations',
          body: t('Biên tập viên kiểm số đếm và bản ghi trùng. Người duyệt xem độ phủ và chọn dữ liệu đủ điều kiện.',
            'The editor checks counts and duplicates. The reviewer examines coverage and decides which observations qualify.'),
          action: 'manager', cta: t('Xem bàn duyệt', 'Open review desk'),
        },
        {
          label: t('Phát hành và tư vấn', 'Outbound logistics'),
          framework: 'Outbound logistics',
          body: t('Một bản đã duyệt trong SQLite cấp dữ liệu cho Dự báo lên xe và Decision Studio. Sinh viên chọn chuyến và lưu Plan B.',
            'One reviewed SQLite release powers Boarding Forecast and Decision Studio. Students choose a trip and save a Plan B.'),
          action: 'student', cta: t('Mở Decision Studio', 'Open Decision Studio'),
        },
        {
          label: t('Tiếp cận sinh viên', 'Marketing and sales'),
          framework: 'Marketing & sales',
          body: t('Mời nhóm sinh viên đi học sáng qua kênh KTX theo cổng và giờ có dữ liệu. Theo dõi họ quay lại ở ngày khác.',
            'Invite students through dormitory channels in the covered morning windows. Track return use on another day.'),
        },
        {
          label: t('Hỗ trợ sau chuyến', 'Service'),
          framework: 'Service',
          body: t('Ghi nhận kết quả lên xe và góp ý. Người duyệt dùng mã bản dữ liệu và tuyến để truy lại vấn đề.',
            'Collect boarding outcomes and feedback. Reviewers trace issues to their release and route.'),
          action: 'scenarios', cta: t('Thử và gửi góp ý', 'Try a scenario and give feedback'),
        },
      ],
      support: [
        [t('Hạ tầng và điều phối', 'Infrastructure and coordination'),
          t('Quyền tiếp cận hai cổng và lịch duyệt giúp khâu thu thập có đủ ngày, khâu phát hành có người chịu trách nhiệm.',
            'Gate access and a review rota support multi-day collection and accountability for releases.')],
        [t('Nhân sự', 'Human resources'),
          t('Huấn luyện cặp quan sát ghi cùng một định nghĩa lượt thử lên xe. Phân công riêng người nhập và người duyệt.',
            'Train observer pairs to count the same boarding events. Assign entry and approval to separate roles.')],
        [t('Phát triển công nghệ', 'Technology development'),
          t('Kiểm quy tắc so sánh, lưu phiên bản và My Journey offline để tái hiện kết quả đã tư vấn.',
            'Test comparison rules and retain releases and offline plans so displayed advice can be reconstructed.')],
        [t('Mua sắm và nguồn dữ liệu', 'Procurement'),
          t('Chọn nguồn lịch và hosting phù hợp pilot. Đối chiếu mã tuyến, cổng và hạn dữ liệu trước khi ghép.',
            'Choose schedule sources and hosting for the pilot. Reconcile route, gate and validity before combining sources.')],
      ],
      baseline: [
        t('Xin quyền quan sát và kiểm lịch', 'Secure access and check schedules'),
        t('Ghi nhận tại hai cổng', 'Count events at two gates'),
        t('Đối chiếu bảng ghi theo chuyến', 'Reconcile departure records'),
        t('Duyệt tệp để tư vấn trước lúc đi', 'Review the file for pre-trip advice'),
      ],
      toBe: [
        t('Nhập thời điểm và số đếm', 'Enter departure and counts'),
        t('Kiểm trùng, giới hạn và độ phủ', 'Validate, deduplicate and assess coverage'),
        t('Duyệt rồi phát hành bản dữ liệu có phiên bản', 'Approve and publish a versioned release'),
        t('So sánh chuyến, lưu và ghi nhận kết quả', 'Compare, save and record an outcome'),
      ],
      cases: [
        {
          id: 'morning', title: t('Đi học lúc 07:00', 'Reach class at 07:00'), action: 'case-base',
          steps: t('Mở ca mẫu. Đọc giờ đến, tỷ lệ không lên được xe và lý do loại hai phương án. Sau đó lưu hành trình.',
            'Open the sample. Read arrival, boarding evidence and both exclusions, then save the plan.'),
          expected: t('Bus B đứng đầu với 5/100 lượt. Bus A là Plan B. Xe công nghệ vượt 10.000 đ và đi bộ vượt 12 phút.',
            'Bus B ranks first with 5/100 attempts left behind. Bus A is Plan B. Ride-hailing exceeds VND 10,000 and walking exceeds 12 minutes.'),
        },
        {
          id: 'unknown', title: t('Thiếu quan sát tại Cổng 2', 'Missing Gate 2 evidence'), action: 'case-unknown',
          steps: t('Mở ca thiếu quan sát rồi tìm lịch Bus B và phương án được xếp hạng.', 'Open the sparse-evidence case and find Bus B’s schedule and the ranked option.'),
          expected: t('Bus B hiện lịch tham khảo với trạng thái Chưa rõ. Bus A là lựa chọn duy nhất và có thể trễ.',
            'Bus B has a reference schedule and Unknown risk. Only Bus A ranks, with possible late arrival.'),
        },
        {
          id: 'bounds', title: t('Số đếm sai hoặc quan sát trùng', 'Invalid or duplicate observation'), action: 'example-invalid',
          steps: t('Ở màn Nhân viên, gửi 31 lượt không lên được trên 30 lượt thử. Sửa về 3 rồi gửi. Thử gửi lặp cùng chuyến.',
            'On the Observer screen, submit 31 left behind out of 30 attempts. Correct it to 3 and submit again. Then repeat the departure.'),
          expected: t('Lần đầu báo lỗi ngay ở ô số đếm. Bản hợp lệ vào hàng chờ. Lần lặp bị từ chối.',
            'The count field shows the first error. The valid row enters review. The repeated row is rejected.'),
        },
        {
          id: 'publish', title: t('Duyệt bản ghi và phát hành', 'Review a record and publish'), action: 'example-warning',
          steps: t('Gửi ca Bus B ngày 27/11 với 32/40 lượt không lên được. Chuyển vai Quản lý, duyệt đúng hàng đó, xem bản dự thảo rồi phát hành.',
            'Submit the 27 Nov Bus B observation with 32/40 left behind. Switch to Manager, approve that row, inspect the draft and publish it.'),
          expected: t('Ở bản gốc, Bus B đổi từ 5/100 lên 37/140 khi chỉ phát hành hàng này. Cảnh báo xuất hiện và hai màn sinh viên đọc bản mới.',
            'From the initial release, publishing only this row changes Bus B from 5/100 to 37/140. An alert appears and both student screens read the new release.'),
        },
        {
          id: 'offline', title: t('Mở lại hành trình đã lưu', 'Reopen an offline plan'), action: 'journey',
          steps: t('Lưu ca 07:00 trước. Ngắt Internet, giữ backend chạy rồi tải lại My Journey và đối chiếu thời điểm lưu cùng mã dữ liệu.',
            'Save the 07:00 case first. Disconnect from the internet, keep the local server running, and reload My Journey, then check the save time and release ID.'),
          expected: t('Phương án chính và Plan B vẫn đọc được cùng bản dữ liệu tại thời điểm lưu.',
            'The main option and Plan B remain readable with the release used at the time of saving.'),
        },
      ],
    };
  }

  globalThis.B4UMISTrackB = content;
})();
