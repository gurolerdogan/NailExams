/**
 * Past papers we can open directly: paper id → series → [question paper, mark scheme], as paths
 * under https://qualifications.pearson.com/content/dam/pdf/ (read through getPaperPdfs()).
 *
 * Pearson Edexcel only: every International A Level unit and UK A-Level paper in PAPER_MAP, standard
 * papers (no regional "A"/"R" versions), Jan 2020 – Dec 2025. Taken from Pearson's own course-materials
 * pages on 2026-12-19; every file was opened and returned a PDF. Only Pearson's public folder: papers
 * still behind its teacher login (`/content/dam/secure/`) are left out, and so are sittings where
 * Pearson lists only one of the two files or its link is broken. Not here: 9ma0-03 (Pearson prints
 * Paper 3 as two booklets, statistics and mechanics, so there is no one PDF to open).
 * Guarded by data/__tests__/paperPdfs.test.ts.
 *
 * File names are Pearson's and are not consistent (case, _ vs -, rms vs msc): never "fix" them.
 */

const AL_BIOLOGY = 'A-Level/Biology/2015/Exam-materials/';
const AL_BUSINESS = 'A-Level/Business/2015/Exam-materials/';
const AL_CHEMISTRY = 'A-Level/Chemistry/2015/Exam-materials/';
const AL_ECONOMICS = 'A-Level/Economics/2015/Exam-materials/';
const AL_MATHEMATICS = 'A-Level/Mathematics/2017/Exam-materials/';
const AL_PHYSICS = 'A-Level/Physics/2015/Exam-materials/';
const AL_POLITICS = 'A-Level/Politics/2017/Exam-materials/';
const AL_PSYCHOLOGY = 'A-Level/Psychology/2015/Exam-materials/';
const IAL_ACCOUNTING = 'International-Advanced-Level/Accounting/2015/Exam-materials/';
const IAL_ACCOUNTING_OLD = 'International%20Advanced%20Level/Accounting/2015/Exam-materials/';
const IAL_BIOLOGY = 'International-Advanced-Level/Biology/2018/Exam-materials/';
const IAL_BIOLOGY_OLD = 'International%20Advanced%20Level/Biology/2018/Exam-materials/';
const IAL_BUSINESS = 'International-Advanced-Level/Business/2018/Exam-materials/';
const IAL_BUSINESS_OLD = 'International%20Advanced%20Level/Business/2018/Exam-materials/';
const IAL_CHEMISTRY = 'International-Advanced-Level/Chemistry/2018/Exam-materials/';
const IAL_CHEMISTRY_OLD = 'International%20Advanced%20Level/Chemistry/2018/Exam-materials/';
const IAL_ECONOMICS = 'International-Advanced-Level/Economics/2018/Exam-materials/';
const IAL_ECONOMICS_OLD = 'International%20Advanced%20Level/Economics/2018/Exam-materials/';
const IAL_MATHEMATICS = 'International-Advanced-Level/Mathematics/2018/Exam-materials/';
const IAL_MATHEMATICS_OLD = 'International%20Advanced%20Level/Mathematics/2018/Exam-materials/';
const IAL_PHYSICS = 'International-Advanced-Level/Physics/2018/Exam-materials/';
const IAL_PHYSICS_OLD = 'International%20Advanced%20Level/Physics/2018/Exam-materials/';
const IAL_PSYCHOLOGY = 'International-Advanced-Level/Psychology/2015/Exam-materials/';
const IAL_PSYCHOLOGY_OLD = 'International%20Advanced%20Level/psychology/2015/Exam-materials/';

/** App paper id → Pearson's paper code, where the file names don't use the id (option papers). */
export const PEARSON_CODE: Record<string, string> = {
  '9fm0-fs1': '9fm0-3b',
  '9fm0-fm1': '9fm0-3c',
  '9pl0-03': '9pl0-3a',
};

export const PAPER_PDFS: Record<string, Record<string, readonly [string, string]>> = {
  wac11: {
    '2025-10': [
      IAL_ACCOUNTING + 'wac11-01-que-20251021.pdf',
      IAL_ACCOUNTING + 'wac11-01-rms-20260122.pdf',
    ],
    '2025-06': [
      IAL_ACCOUNTING + 'wac11-01-que-20250510.pdf',
      IAL_ACCOUNTING + 'wac11-01-rms-20250814.pdf',
    ],
    '2025-01': [
      IAL_ACCOUNTING + 'wac11-01-que-20250122.pdf',
      IAL_ACCOUNTING + 'wac11-01-rms-20250306.pdf',
    ],
    '2024-10': [
      IAL_ACCOUNTING + 'wac11-01-que-20241019.pdf',
      IAL_ACCOUNTING + 'wac11-01-rms-20250116.pdf',
    ],
    '2024-06': [
      IAL_ACCOUNTING + 'wac11-01-que-20240511.pdf',
      IAL_ACCOUNTING + 'wac11-01-rms-20240815.pdf',
    ],
    '2024-01': [
      IAL_ACCOUNTING + 'wac11-01-que-20240112.pdf',
      IAL_ACCOUNTING + 'wac11-01-rms-20240307.pdf',
    ],
    '2023-10': [
      IAL_ACCOUNTING + 'wac11-01-que-20231013.pdf',
      IAL_ACCOUNTING + 'wac11-01-rms-20240118.pdf',
    ],
    '2023-06': [
      IAL_ACCOUNTING + 'wac11-01-que-20230520.pdf',
      IAL_ACCOUNTING + 'wac11-01-rms-20230817.pdf',
    ],
    '2023-01': [
      IAL_ACCOUNTING_OLD + 'wac11-01-que-20230119.pdf',
      IAL_ACCOUNTING_OLD + 'wac11-01-rms-20230302.pdf',
    ],
    '2022-10': [
      IAL_ACCOUNTING_OLD + 'wac11-01-que-20221014.pdf',
      IAL_ACCOUNTING_OLD + 'wac11-01-rms-20230112.pdf',
    ],
    '2022-06': [
      IAL_ACCOUNTING_OLD + 'wac11-01-que-20220528.pdf',
      IAL_ACCOUNTING_OLD + 'wac11-01-rms-20220818.pdf',
    ],
    '2022-01': [
      IAL_ACCOUNTING_OLD + 'WAC11_01_que_20220121.pdf',
      IAL_ACCOUNTING_OLD + 'WAC11_01_rms_20220303.pdf',
    ],
    '2021-10': [
      IAL_ACCOUNTING_OLD + 'WAC11_01_que_20211021.pdf',
      IAL_ACCOUNTING_OLD + 'WAC11_01_rms_20220113.pdf',
    ],
    '2021-06': [
      IAL_ACCOUNTING_OLD + 'WAC11_01_que_20210429.pdf',
      IAL_ACCOUNTING_OLD + 'WAC11_01_rms_20210604.pdf',
    ],
    '2021-01': [
      IAL_ACCOUNTING_OLD + 'WAC11_01_que_20210304.pdf',
      IAL_ACCOUNTING_OLD + 'WAC11_01_msc_20210304.pdf',
    ],
    '2020-01': [
      IAL_ACCOUNTING_OLD + 'WAC11_01_que_20200305.pdf',
      IAL_ACCOUNTING_OLD + 'WAC11_01_rms_20200305.pdf',
    ],
  },
  wac12: {
    '2025-10': [
      IAL_ACCOUNTING + 'wac12-01-que-20251028.pdf',
      IAL_ACCOUNTING + 'wac12-01-rms-20260122.pdf',
    ],
    '2025-06': [
      IAL_ACCOUNTING + 'wac12-01-que-20250524.pdf',
      IAL_ACCOUNTING + 'wac12-01-rms-20250814.pdf',
    ],
    '2025-01': [
      IAL_ACCOUNTING + 'wac12-01-que-20250114.pdf',
      IAL_ACCOUNTING + 'wac12-01-rms-20250306.pdf',
    ],
    '2024-10': [
      IAL_ACCOUNTING + 'wac12-01-que-20241026.pdf',
      IAL_ACCOUNTING + 'wac12-01-rms-20250116.pdf',
    ],
    '2024-06': [
      IAL_ACCOUNTING + 'wac12-01-que-20240525.pdf',
      IAL_ACCOUNTING + 'wac12-01-rms-20240815.pdf',
    ],
    '2024-01': [
      IAL_ACCOUNTING + 'wac12-01-que-20240123.pdf',
      IAL_ACCOUNTING + 'wac12-01-rms-20240307.pdf',
    ],
    '2023-10': [
      IAL_ACCOUNTING + 'wac12-01-que-20231028.pdf',
      IAL_ACCOUNTING + 'wac12-01-rms-20240118.pdf',
    ],
    '2023-06': [
      IAL_ACCOUNTING + 'wac12-01-que-20230607.pdf',
      IAL_ACCOUNTING + 'wac12-01-rms-20230817.pdf',
    ],
    '2023-01': [
      IAL_ACCOUNTING_OLD + 'wac12-01-que-20230112.pdf',
      IAL_ACCOUNTING_OLD + 'wac12-01-rms-20230302.pdf',
    ],
    '2022-10': [
      IAL_ACCOUNTING_OLD + 'wac12-01-que-20221029.pdf',
      IAL_ACCOUNTING_OLD + 'wac12-01-rms-20230112.pdf',
    ],
    '2022-06': [
      IAL_ACCOUNTING_OLD + 'wac12-01-que-20220614.pdf',
      IAL_ACCOUNTING_OLD + 'wac12-01-rms-20220818.pdf',
    ],
    '2022-01': [
      IAL_ACCOUNTING_OLD + 'WAC12_01_que_20220113.pdf',
      IAL_ACCOUNTING_OLD + 'WAC12_01_rms_20220303.pdf',
    ],
    '2021-10': [
      IAL_ACCOUNTING_OLD + 'WAC12_01_que_20211029.pdf',
      IAL_ACCOUNTING_OLD + 'WAC12_01_rms_20220113.pdf',
    ],
    '2021-06': [
      IAL_ACCOUNTING_OLD + 'WAC12_01_que_20210423.pdf',
      IAL_ACCOUNTING_OLD + 'WAC12_01_rms_20210604.pdf',
    ],
    '2021-01': [
      IAL_ACCOUNTING_OLD + 'WAC12_01_que_20210304.pdf',
      IAL_ACCOUNTING_OLD + 'WAC12_01_msc_20210304.pdf',
    ],
    '2020-10': [
      IAL_ACCOUNTING_OLD + 'WAC12_01_que_20201008.pdf',
      IAL_ACCOUNTING_OLD + 'WAC12_01_msc_20210113.pdf',
    ],
    '2020-01': [
      IAL_ACCOUNTING_OLD + 'WAC12_01_que_20200305.pdf',
      IAL_ACCOUNTING_OLD + 'WAC12_01_rms_20200305.pdf',
    ],
  },
  wbi11: {
    '2025-10': [
      IAL_BIOLOGY + 'wbi11-01-que-20251011.pdf',
      IAL_BIOLOGY + 'wbi11-01-rms-20260122.pdf',
    ],
    '2025-06': [
      IAL_BIOLOGY + 'wbi11-01-que-20250507.pdf',
      IAL_BIOLOGY + 'wbi11-01-rms-20250814.pdf',
    ],
    '2025-01': [
      IAL_BIOLOGY + 'wbi11-01-que-20250111.pdf',
      IAL_BIOLOGY + 'wbi11-01-rms-20250306.pdf',
    ],
    '2024-10': [
      IAL_BIOLOGY + 'wbi11-01-que-20241009.pdf',
      IAL_BIOLOGY + 'wbi11-01-rms-20250116.pdf',
    ],
    '2024-06': [
      IAL_BIOLOGY + 'wbi11-01-que-20240508.pdf',
      IAL_BIOLOGY + 'wbi11-01-rms-20240815.pdf',
    ],
    '2024-01': [
      IAL_BIOLOGY + 'wbi11-01-que-20240109.pdf',
      IAL_BIOLOGY + 'wbi11-01-rms-20240307.pdf',
    ],
    '2023-10': [
      IAL_BIOLOGY + 'wbi11-01-que-20231010.pdf',
      IAL_BIOLOGY + 'wbi11-01-rms-20240118.pdf',
    ],
    '2023-06': [
      IAL_BIOLOGY + 'wbi11-01-que-20230509.pdf',
      IAL_BIOLOGY + 'wbi11-01-rms-20230817.pdf',
    ],
    '2023-01': [
      IAL_BIOLOGY_OLD + 'wbi11-01-que-20230110.pdf',
      IAL_BIOLOGY_OLD + 'wbi11-01-rms-20230302.pdf',
    ],
    '2022-10': [
      IAL_BIOLOGY_OLD + 'wbi11-01-que-20221011.pdf',
      IAL_BIOLOGY_OLD + 'wbi11-01-rms-20230112.pdf',
    ],
    '2022-06': [
      IAL_BIOLOGY_OLD + 'wbi11-01-que-20220510.pdf',
      IAL_BIOLOGY_OLD + 'wbi11-01-rms-20220818.pdf',
    ],
    '2022-01': [
      IAL_BIOLOGY_OLD + 'WBI11_01_que_20220108.pdf',
      IAL_BIOLOGY_OLD + 'WBI11_01_rms_20220303.pdf',
    ],
    '2021-10': [
      IAL_BIOLOGY_OLD + 'WBI11_01_que_20211005.pdf',
      IAL_BIOLOGY_OLD + 'WBI11_01_rms_20220113.pdf',
    ],
    '2021-06': [
      IAL_BIOLOGY_OLD + 'WBI11_01_que_20210421.pdf',
      IAL_BIOLOGY_OLD + 'WBI11_01_rms_20210604.pdf',
    ],
    '2021-01': [
      IAL_BIOLOGY_OLD + 'WBI11_01_que_20210304.pdf',
      IAL_BIOLOGY_OLD + 'WBI11_01_msc_20210304.pdf',
    ],
    '2020-10': [
      IAL_BIOLOGY_OLD + 'WBI11_01_que_20201006.pdf',
      IAL_BIOLOGY_OLD + 'WBI11_01_msc_20210113.pdf',
    ],
    '2020-01': [
      IAL_BIOLOGY_OLD + 'WBI11_01_que_20200305.pdf',
      IAL_BIOLOGY_OLD + 'WBI11_01_rms_20200305.pdf',
    ],
  },
  wbi12: {
    '2025-10': [
      IAL_BIOLOGY + 'wbi12-01-que-20251015.pdf',
      IAL_BIOLOGY + 'wbi12-01-rms-20260122.pdf',
    ],
    '2025-06': [
      IAL_BIOLOGY + 'wbi12-01-que-20250517.pdf',
      IAL_BIOLOGY + 'wbi12-01-rms-20250814.pdf',
    ],
    '2025-01': [
      IAL_BIOLOGY + 'wbi12-01-que-20250116.pdf',
      IAL_BIOLOGY + 'wbi12-01-rms-20250306.pdf',
    ],
    '2024-10': [
      IAL_BIOLOGY + 'wbi12-01-que-20241012.pdf',
      IAL_BIOLOGY + 'wbi12-01-rms-20250116.pdf',
    ],
    '2024-06': [
      IAL_BIOLOGY + 'wbi12-01-que-20240518.pdf',
      IAL_BIOLOGY + 'wbi12-01-rms-20240815.pdf',
    ],
    '2024-01': [
      IAL_BIOLOGY + 'wbi12-01-que-20240116.pdf',
      IAL_BIOLOGY + 'wbi12-01-rms-20240307.pdf',
    ],
    '2023-10': [
      IAL_BIOLOGY + 'wbi12-01-que-20231013.pdf',
      IAL_BIOLOGY + 'wbi12-01-rms-20240118.pdf',
    ],
    '2023-06': [
      IAL_BIOLOGY + 'wbi12-01-que-20230520.pdf',
      IAL_BIOLOGY + 'wbi12-01-rms-20230817.pdf',
    ],
    '2023-01': [
      IAL_BIOLOGY_OLD + 'wbi12-01-que-20230113.pdf',
      IAL_BIOLOGY_OLD + 'wbi12-01-rms-20230302.pdf',
    ],
    '2022-10': [
      IAL_BIOLOGY_OLD + 'wbi12-01-que-20221014.pdf',
      IAL_BIOLOGY_OLD + 'wbi12-01-rms-20230112.pdf',
    ],
    '2022-06': [
      IAL_BIOLOGY_OLD + 'wbi12-01-que-20220518.pdf',
      IAL_BIOLOGY_OLD + 'wbi12-01-rms-20220818.pdf',
    ],
    '2022-01': [
      IAL_BIOLOGY_OLD + 'WBI12_01_que_20220114.pdf',
      IAL_BIOLOGY_OLD + 'WBI12_01_rms_20220303.pdf',
    ],
    '2021-10': [
      IAL_BIOLOGY_OLD + 'WBI12_01_que_20211008.pdf',
      IAL_BIOLOGY_OLD + 'WBI12_01_rms_20220113.pdf',
    ],
    '2021-06': [
      IAL_BIOLOGY_OLD + 'WBI12_01_que_20210505.pdf',
      IAL_BIOLOGY_OLD + 'WBI12_01_rms_20210604.pdf',
    ],
    '2021-01': [
      IAL_BIOLOGY_OLD + 'WBI12_01_que_20210304.pdf',
      IAL_BIOLOGY_OLD + 'WBI12_01_msc_20210304.pdf',
    ],
    '2020-10': [
      IAL_BIOLOGY_OLD + 'WBI12_01_que_20201009.pdf',
      IAL_BIOLOGY_OLD + 'WBI12_01_msc_20210113.pdf',
    ],
    '2020-01': [
      IAL_BIOLOGY_OLD + 'WBI12_01_que_20200305.pdf',
      IAL_BIOLOGY_OLD + 'WBI12_01_rms_20200305.pdf',
    ],
  },
  wbi13: {
    '2025-10': [
      IAL_BIOLOGY + 'wbi13-01-que-20251017.pdf',
      IAL_BIOLOGY + 'wbi13-01-rms-20260122.pdf',
    ],
    '2025-06': [
      IAL_BIOLOGY + 'wbi13-01-que-20250522.pdf',
      IAL_BIOLOGY + 'wbi13-01-rms-20250814.pdf',
    ],
    '2025-01': [
      IAL_BIOLOGY + 'wbi13-01-que-20250121.pdf',
      IAL_BIOLOGY + 'wbi13-01-rms-20250306.pdf',
    ],
    '2024-10': [
      IAL_BIOLOGY + 'wbi13-01-que-20241017.pdf',
      IAL_BIOLOGY + 'wbi13-01-rms-20250116.pdf',
    ],
    '2024-06': [
      IAL_BIOLOGY + 'wbi13-01-que-20240523.pdf',
      IAL_BIOLOGY + 'wbi13-01-rms-20240815.pdf',
    ],
    '2024-01': [
      IAL_BIOLOGY + 'wbi13-01-que-20240120.pdf',
      IAL_BIOLOGY + 'wbi13-01-rms-20240307.pdf',
    ],
    '2023-10': [
      IAL_BIOLOGY + 'wbi13-01-que-20231018.pdf',
      IAL_BIOLOGY + 'wbi13-01-rms-20240118.pdf',
    ],
    '2023-06': [
      IAL_BIOLOGY + 'wbi13-01-que-20230525.pdf',
      IAL_BIOLOGY + 'wbi13-01-rms-20230817.pdf',
    ],
    '2023-01': [
      IAL_BIOLOGY_OLD + 'wbi13-01-que-20230118.pdf',
      IAL_BIOLOGY_OLD + 'wbi13-01-rms-20230302.pdf',
    ],
    '2022-10': [
      IAL_BIOLOGY_OLD + 'wbi13-01-que-20221019.pdf',
      IAL_BIOLOGY_OLD + 'wbi13-01-rms-20230112.pdf',
    ],
    '2022-06': [
      IAL_BIOLOGY_OLD + 'wbi13-01-que-20220526.pdf',
      IAL_BIOLOGY_OLD + 'wbi13-01-rms-20220818.pdf',
    ],
    '2022-01': [
      IAL_BIOLOGY_OLD + 'WBI13_01_que_20220120.pdf',
      IAL_BIOLOGY_OLD + 'WBI13_01_rms_20220303.pdf',
    ],
    '2021-10': [
      IAL_BIOLOGY_OLD + 'WBI13_01_que_20211013.pdf',
      IAL_BIOLOGY_OLD + 'WBI13_01_rms_20220113.pdf',
    ],
    '2021-06': [
      IAL_BIOLOGY_OLD + 'WBI13_01_que_20210506.pdf',
      IAL_BIOLOGY_OLD + 'WBI13_01_rms_20210604.pdf',
    ],
    '2021-01': [
      IAL_BIOLOGY_OLD + 'WBI13_01_que_20210304.pdf',
      IAL_BIOLOGY_OLD + 'WBI13_01_msc_20210304.pdf',
    ],
    '2020-10': [
      IAL_BIOLOGY_OLD + 'WBI13_01_que_20201014.pdf',
      IAL_BIOLOGY_OLD + 'WBI13_01_msc_20210113.pdf',
    ],
    '2020-01': [
      IAL_BIOLOGY_OLD + 'WBI13_01_que_20200305.pdf',
      IAL_BIOLOGY_OLD + 'WBI13_01_rms_20200305.pdf',
    ],
  },
  wbi14: {
    '2025-10': [
      IAL_BIOLOGY + 'wbi14-01-que-20251024.pdf',
      IAL_BIOLOGY + 'wbi14-01-rms-20260122.pdf',
    ],
    '2025-06': [
      IAL_BIOLOGY + 'wbi14-01-que-20250528.pdf',
      IAL_BIOLOGY + 'wbi14-01-rms-20250814.pdf',
    ],
    '2025-01': [
      IAL_BIOLOGY + 'wbi14-01-que-20250110.pdf',
      IAL_BIOLOGY + 'wbi14-01-rms-20250306.pdf',
    ],
    '2024-10': [
      IAL_BIOLOGY + 'wbi14-01-que-20241022.pdf',
      IAL_BIOLOGY + 'wbi14-01-rms-20250116.pdf',
    ],
    '2024-06': [
      IAL_BIOLOGY + 'wbi14-01-que-20240529.pdf',
      IAL_BIOLOGY + 'wbi14-01-rms-20240815.pdf',
    ],
    '2024-01': [
      IAL_BIOLOGY + 'wbi14-01-que-20240112.pdf',
      IAL_BIOLOGY + 'wbi14-01-rms-20240307.pdf',
    ],
    '2023-10': [
      IAL_BIOLOGY + 'wbi14-01-que-20231020.pdf',
      IAL_BIOLOGY + 'wbi14-01-rms-20240118.pdf',
    ],
    '2023-06': [
      IAL_BIOLOGY + 'wbi14-01-que-20230602.pdf',
      IAL_BIOLOGY + 'wbi14-01-rms-20230817.pdf',
    ],
    '2023-01': [
      IAL_BIOLOGY_OLD + 'wbi14-01-que-20230315.pdf',
      IAL_BIOLOGY_OLD + 'wbi14-01-rms-20230302.pdf',
    ],
    '2022-10': [
      IAL_BIOLOGY_OLD + 'wbi14-01-que-20221021.pdf',
      IAL_BIOLOGY_OLD + 'wbi14-01-rms-20230112.pdf',
    ],
    '2022-06': [
      IAL_BIOLOGY_OLD + 'wbi14-01-que-20220528.pdf',
      IAL_BIOLOGY_OLD + 'wbi14-01-rms-20220818.pdf',
    ],
    '2022-01': [
      IAL_BIOLOGY_OLD + 'WBI14_01_que_20220112.pdf',
      IAL_BIOLOGY_OLD + 'WBI14_01_rms_20220303.pdf',
    ],
    '2021-10': [
      IAL_BIOLOGY_OLD + 'WBI14_01_que_20211016.pdf',
      IAL_BIOLOGY_OLD + 'WBI14_01_rms_20220113.pdf',
    ],
    '2021-06': [
      IAL_BIOLOGY_OLD + 'WBI14_01_que_20210419.pdf',
      IAL_BIOLOGY_OLD + 'WBI14_01_rms_20210604.pdf',
    ],
    '2021-01': [
      IAL_BIOLOGY_OLD + 'WBI14_01_que_20210304.pdf',
      IAL_BIOLOGY_OLD + 'WBI14_01_msc_20210304.pdf',
    ],
    '2020-10': [
      IAL_BIOLOGY_OLD + 'WBI14_01_que_20201017.pdf',
      IAL_BIOLOGY_OLD + 'WBI14_01_msc_20210113.pdf',
    ],
  },
  wbi15: {
    '2025-10': [
      IAL_BIOLOGY + 'wbi15-01-que-20251028.pdf',
      IAL_BIOLOGY + 'wbi15-01-rms-20260122.pdf',
    ],
    '2025-06': [
      IAL_BIOLOGY + 'wbi15-01-que-20250607.pdf',
      IAL_BIOLOGY + 'wbi15-01-rms-20250814.pdf',
    ],
    '2025-01': [
      IAL_BIOLOGY + 'wbi15-01-que-20250115.pdf',
      IAL_BIOLOGY + 'wbi15-01-rms-20250306.pdf',
    ],
    '2024-10': [
      IAL_BIOLOGY + 'wbi15-01-que-20241025.pdf',
      IAL_BIOLOGY + 'wbi15-01-rms-20250116.pdf',
    ],
    '2024-06': [
      IAL_BIOLOGY + 'wbi15-01-que-20240608.pdf',
      IAL_BIOLOGY + 'wbi15-01-rms-20240815.pdf',
    ],
    '2024-01': [
      IAL_BIOLOGY + 'wbi15-01-que-20240118.pdf',
      IAL_BIOLOGY + 'wbi15-01-rms-20240307.pdf',
    ],
    '2023-10': [
      IAL_BIOLOGY + 'wbi15-01-que-20231024.pdf',
      IAL_BIOLOGY + 'wbi15-01-rms-20240118.pdf',
    ],
    '2023-06': [
      IAL_BIOLOGY + 'wbi15-01-que-20230606.pdf',
      IAL_BIOLOGY + 'wbi15-01-rms-20230817.pdf',
    ],
    '2023-01': [
      IAL_BIOLOGY_OLD + 'wbi15-01-que-20230117.pdf',
      IAL_BIOLOGY_OLD + 'wbi15-01-rms-20230302.pdf',
    ],
    '2022-10': [
      IAL_BIOLOGY_OLD + 'wbi15-01-que-20221025.pdf',
      IAL_BIOLOGY_OLD + 'wbi15-01-rms-20230112.pdf',
    ],
    '2022-06': [
      IAL_BIOLOGY_OLD + 'wbi15-01-que-20220609.pdf',
      IAL_BIOLOGY_OLD + 'wbi15-01-rms-20220818.pdf',
    ],
    '2022-01': [
      IAL_BIOLOGY_OLD + 'WBI15_01_que_20220118.pdf',
      IAL_BIOLOGY_OLD + 'WBI15_01_rms_20220303.pdf',
    ],
    '2021-10': [
      IAL_BIOLOGY_OLD + 'wbi15-01-que-20211021.pdf',
      IAL_BIOLOGY_OLD + 'WBI15_01_rms_20220113.pdf',
    ],
    '2021-06': [
      IAL_BIOLOGY_OLD + 'WBI15_01_que_20210430.pdf',
      IAL_BIOLOGY_OLD + 'WBI15_01_rms_20210604.pdf',
    ],
    '2021-01': [
      IAL_BIOLOGY_OLD + 'WBI15_01_que_20210304.pdf',
      IAL_BIOLOGY_OLD + 'WBI15_01_msc_20210304.pdf',
    ],
    '2020-10': [
      IAL_BIOLOGY_OLD + 'WBI15_01_que_20201022.pdf',
      IAL_BIOLOGY_OLD + 'WBI15_01_msc_20210113.pdf',
    ],
  },
  wbi16: {
    '2025-10': [
      IAL_BIOLOGY + 'wbi16-01-que-20251030.pdf',
      IAL_BIOLOGY + 'wbi16-01-rms-20260122.pdf',
    ],
    '2025-06': [
      IAL_BIOLOGY + 'wbi16-01-que-20250612.pdf',
      IAL_BIOLOGY + 'wbi16-01-rms-20250814.pdf',
    ],
    '2025-01': [
      IAL_BIOLOGY + 'wbi16-01-que-20250124.pdf',
      IAL_BIOLOGY + 'wbi16-01-rms-20250306.pdf',
    ],
    '2024-10': [
      IAL_BIOLOGY + 'wbi16-01-que-20241030.pdf',
      IAL_BIOLOGY + 'wbi16-01-rms-20250116.pdf',
    ],
    '2024-06': [
      IAL_BIOLOGY + 'wbi16-01-que-20240613.pdf',
      IAL_BIOLOGY + 'wbi16-01-rms-20240815.pdf',
    ],
    '2024-01': [
      IAL_BIOLOGY + 'wbi16-01-que-20240124.pdf',
      IAL_BIOLOGY + 'wbi16-01-rms-20240307.pdf',
    ],
    '2023-10': [
      IAL_BIOLOGY + 'wbi16-01-que-20231026.pdf',
      IAL_BIOLOGY + 'wbi16-01-rms-20240118.pdf',
    ],
    '2023-06': [
      IAL_BIOLOGY + 'wbi16-01-que-20230617.pdf',
      IAL_BIOLOGY + 'wbi16-01-rms-20230817.pdf',
    ],
    '2023-01': [
      IAL_BIOLOGY_OLD + 'wbi16-01-que-20230121.pdf',
      IAL_BIOLOGY_OLD + 'wbi16-01-rms-20230302.pdf',
    ],
    '2022-10': [
      IAL_BIOLOGY_OLD + 'wbi16-01-que-20221027.pdf',
      IAL_BIOLOGY_OLD + 'wbi16-01-rms-20230112.pdf',
    ],
    '2022-06': [
      IAL_BIOLOGY_OLD + 'wbi16-01-que-20220617.pdf',
      IAL_BIOLOGY_OLD + 'wbi16-01-rms-20220818.pdf',
    ],
    '2022-01': [
      IAL_BIOLOGY_OLD + 'WBI16_01_que_20220122.pdf',
      IAL_BIOLOGY_OLD + 'WBI16_01_rms_20220303.pdf',
    ],
    '2021-10': [
      IAL_BIOLOGY_OLD + 'WBI16_01_que_20211026.pdf',
      IAL_BIOLOGY_OLD + 'WBI16_01_rms_20220113.pdf',
    ],
    '2021-06': [
      IAL_BIOLOGY_OLD + 'WBI16_01_que_20210505.pdf',
      IAL_BIOLOGY_OLD + 'WBI16_01_rms_20210604.pdf',
    ],
    '2021-01': [
      IAL_BIOLOGY_OLD + 'WBI16_01_que_20210304.pdf',
      IAL_BIOLOGY_OLD + 'WBI16_01_msc_20210304.pdf',
    ],
    '2020-10': [
      IAL_BIOLOGY_OLD + 'WBI16_01_que_20201027.pdf',
      IAL_BIOLOGY_OLD + 'WBI16_01_msc_20210113.pdf',
    ],
  },
  wbs11: {
    '2025-10': [
      IAL_BUSINESS + 'wbs11-01-que-20251009.pdf',
      IAL_BUSINESS + 'wbs11-01-rms-20260122.pdf',
    ],
    '2025-06': [
      IAL_BUSINESS + 'wbs11-01-que-20250508.pdf',
      IAL_BUSINESS + 'wbs11-01-rms-20250814.pdf',
    ],
    '2025-01': [
      IAL_BUSINESS + 'wbs11-01-que-20250110.pdf',
      IAL_BUSINESS + 'wbs11-01-rms-20250306.pdf',
    ],
    '2024-10': [
      IAL_BUSINESS + 'wbs11-01-que-20241009.pdf',
      IAL_BUSINESS + 'wbs11-01-rms-20250116.pdf',
    ],
    '2024-06': [
      IAL_BUSINESS + 'wbs11-01-que-20240509.pdf',
      IAL_BUSINESS + 'wbs11-01-rms-20240815.pdf',
    ],
    '2024-01': [
      IAL_BUSINESS + 'wbs11-01-que-20240109.pdf',
      IAL_BUSINESS + 'wbs11-01-rms-20240307.pdf',
    ],
    '2023-10': [
      IAL_BUSINESS + 'wbs11-01-que-20231011.pdf',
      IAL_BUSINESS + 'wbs11-01-rms-20240118.pdf',
    ],
    '2023-01': [
      IAL_BUSINESS_OLD + 'wbs11-01-que-20230112.pdf',
      IAL_BUSINESS_OLD + 'wbs11-01-rms-20230302.pdf',
    ],
    '2022-10': [
      IAL_BUSINESS_OLD + 'wbs11-01-que-20221012.pdf',
      IAL_BUSINESS_OLD + 'wbs11-01-rms-20230112.pdf',
    ],
    '2022-06': [
      IAL_BUSINESS_OLD + 'wbs11-01-que-20220510.pdf',
      IAL_BUSINESS_OLD + 'wbs11-01-rms-20220818.pdf',
    ],
    '2022-01': [
      IAL_BUSINESS_OLD + 'WBS11_01_que_20220108.pdf',
      IAL_BUSINESS_OLD + 'WBS11_01_rms_20220303.pdf',
    ],
    '2021-10': [
      IAL_BUSINESS_OLD + 'WBS11_01_que_20211005.pdf',
      IAL_BUSINESS_OLD + 'WBS11_01_rms_20220113.pdf',
    ],
    '2021-06': [
      IAL_BUSINESS_OLD + 'WBS11_01_que_20210422.pdf',
      IAL_BUSINESS_OLD + 'WBS11_01_rms_20210604.pdf',
    ],
    '2021-01': [
      IAL_BUSINESS_OLD + 'WBS11_01_que_20210304.pdf',
      IAL_BUSINESS_OLD + 'WBS11_01_msc_20210304.pdf',
    ],
    '2020-10': [
      IAL_BUSINESS_OLD + 'WBS11_01_que_20201014.pdf',
      IAL_BUSINESS_OLD + 'WBS11_01_msc_20210113.pdf',
    ],
    '2020-01': [
      IAL_BUSINESS_OLD + 'WBS11_01_que_20200305.pdf',
      IAL_BUSINESS_OLD + 'WBS11_01_rms_20200305.pdf',
    ],
  },
  wbs12: {
    '2025-10': [
      IAL_BUSINESS + 'wbs12-01-que-20251015.pdf',
      IAL_BUSINESS + 'wbs12-01-rms-20260122.pdf',
    ],
    '2025-06': [
      IAL_BUSINESS + 'wbs12-01-que-20250513.pdf',
      IAL_BUSINESS + 'wbs12-01-rms-20250814.pdf',
    ],
    '2025-01': [
      IAL_BUSINESS + 'wbs12-01-que-20250115.pdf',
      IAL_BUSINESS + 'wbs12-01-rms-20250306.pdf',
    ],
    '2024-10': [
      IAL_BUSINESS + 'wbs12-01-que-20241015.pdf',
      IAL_BUSINESS + 'wbs12-01-rms-20250116.pdf',
    ],
    '2024-06': [
      IAL_BUSINESS + 'wbs12-01-que-20240514.pdf',
      IAL_BUSINESS + 'wbs12-01-rms-20240815.pdf',
    ],
    '2024-01': [
      IAL_BUSINESS + 'wbs12-01-que-20240116.pdf',
      IAL_BUSINESS + 'wbs12-01-rms-20240307.pdf',
    ],
    '2023-10': [
      IAL_BUSINESS + 'wbs12-01-que-20231014.pdf',
      IAL_BUSINESS + 'wbs12-01-rms-20240118.pdf',
    ],
    '2023-01': [
      IAL_BUSINESS_OLD + 'wbs12-01-que-20230117.pdf',
      IAL_BUSINESS_OLD + 'wbs12-01-rms-20230302.pdf',
    ],
    '2022-10': [
      IAL_BUSINESS_OLD + 'wbs12-01-que-20221015.pdf',
      IAL_BUSINESS_OLD + 'wbs12-01-rms-20230112.pdf',
    ],
    '2022-06': [
      IAL_BUSINESS_OLD + 'wbs12-01-que-20220519.pdf',
      IAL_BUSINESS_OLD + 'wbs12-01-rms-20220818.pdf',
    ],
    '2022-01': [
      IAL_BUSINESS_OLD + 'WBS12_01_que_20220119.pdf',
      IAL_BUSINESS_OLD + 'WBS12_01_rms_20220303.pdf',
    ],
    '2021-10': [
      IAL_BUSINESS_OLD + 'WBS12_01_que_20211009.pdf',
      IAL_BUSINESS_OLD + 'WBS12_01_rms_20220113.pdf',
    ],
    '2021-06': [
      IAL_BUSINESS_OLD + 'WBS12_01_que_20210430.pdf',
      IAL_BUSINESS_OLD + 'WBS12_01_rms_20210604.pdf',
    ],
    '2021-01': [
      IAL_BUSINESS_OLD + 'WBS12_01_que_20210304.pdf',
      IAL_BUSINESS_OLD + 'WBS12_01_msc_20210304.pdf',
    ],
    '2020-10': [
      IAL_BUSINESS_OLD + 'WBS12_01_que_20201020.pdf',
      IAL_BUSINESS_OLD + 'WBS12_01_msc_20210113.pdf',
    ],
    '2020-01': [
      IAL_BUSINESS_OLD + 'WBS12_01_que_20200305.pdf',
      IAL_BUSINESS_OLD + 'WBS12_01_rms_20200305.pdf',
    ],
  },
  wbs13: {
    '2025-10': [
      IAL_BUSINESS + 'wbs13-01-que-20251023.pdf',
      IAL_BUSINESS + 'wbs13-01-rms-20260122.pdf',
    ],
    '2025-06': [
      IAL_BUSINESS + 'wbs13-01-que-20250529.pdf',
      IAL_BUSINESS + 'wbs13-01-rms-20250814.pdf',
    ],
    '2025-01': [
      IAL_BUSINESS + 'wbs13-01-que-20250117.pdf',
      IAL_BUSINESS + 'wbs13-01-rms-20250306.pdf',
    ],
    '2024-10': [
      IAL_BUSINESS + 'wbs13-01-que-20241023.pdf',
      IAL_BUSINESS + 'wbs13-01-rms-20250116.pdf',
    ],
    '2024-06': [
      IAL_BUSINESS + 'wbs13-01-que-20240531.pdf',
      IAL_BUSINESS + 'wbs13-01-rms-20240815.pdf',
    ],
    '2024-01': [
      IAL_BUSINESS + 'wbs13-01-que-20240111.pdf',
      IAL_BUSINESS + 'wbs13-01-rms-20240307.pdf',
    ],
    '2023-10': [
      IAL_BUSINESS + 'wbs13-01-que-20231019.pdf',
      IAL_BUSINESS + 'wbs13-01-rms-20240118.pdf',
    ],
    '2023-06': [
      IAL_BUSINESS + 'wbs13-01-que-20230526.pdf',
      IAL_BUSINESS + 'wbs13-01-rms-20230817.pdf',
    ],
    '2023-01': [
      IAL_BUSINESS_OLD + 'wbs13-01-que-20230110.pdf',
      IAL_BUSINESS_OLD + 'wbs13-01-rms-20230302.pdf',
    ],
    '2022-10': [
      IAL_BUSINESS_OLD + 'wbs13-01-que-20221020.pdf',
      IAL_BUSINESS_OLD + 'wbs13-01-rms-20230112.pdf',
    ],
    '2022-06': [
      IAL_BUSINESS_OLD + 'wbs13-01-que-20220531.pdf',
      IAL_BUSINESS_OLD + 'wbs13-01-rms-20220818.pdf',
    ],
    '2022-01': [
      IAL_BUSINESS_OLD + 'WBS13_01_que_20220112.pdf',
      IAL_BUSINESS_OLD + 'WBS13_01_rms_20220303.pdf',
    ],
    '2021-10': [
      IAL_BUSINESS_OLD + 'WBS13_01_que_20211019.pdf',
      IAL_BUSINESS_OLD + 'WBS13_01_rms_20220113.pdf',
    ],
    '2021-06': [
      IAL_BUSINESS_OLD + 'WBS13_01_que_20210427.pdf',
      IAL_BUSINESS_OLD + 'WBS13_01_rms_20210604.pdf',
    ],
    '2021-01': [
      IAL_BUSINESS_OLD + 'WBS13_01_que_20210304.pdf',
      IAL_BUSINESS_OLD + 'WBS13_01_msc_20210304.pdf',
    ],
    '2020-10': [
      IAL_BUSINESS_OLD + 'WBS13_01_que_20201006.pdf',
      IAL_BUSINESS_OLD + 'WBS13_01_msc_20210113.pdf',
    ],
    '2020-01': [
      IAL_BUSINESS_OLD + 'WBS13_01_que_20200305.pdf',
      IAL_BUSINESS_OLD + 'WBS13_01_rms_20200305.pdf',
    ],
  },
  wbs14: {
    '2025-10': [
      IAL_BUSINESS + 'wbs14-01-que-20251030.pdf',
      IAL_BUSINESS + 'wbs14-01-rms-20260122.pdf',
    ],
    '2025-06': [
      IAL_BUSINESS + 'wbs14-01-que-20250605.pdf',
      IAL_BUSINESS + 'wbs14-01-rms-20250814.pdf',
    ],
    '2025-01': [
      IAL_BUSINESS + 'wbs14-01-que-20250121.pdf',
      IAL_BUSINESS + 'wbs14-01-rms-20250306.pdf',
    ],
    '2024-10': [
      IAL_BUSINESS + 'wbs14-01-que-20241030.pdf',
      IAL_BUSINESS + 'wbs14-01-rms-20250116.pdf',
    ],
    '2024-06': [
      IAL_BUSINESS + 'wbs14-01-que-20240606.pdf',
      IAL_BUSINESS + 'wbs14-01-rms-20240815.pdf',
    ],
    '2024-01': [
      IAL_BUSINESS + 'wbs14-01-que-20240118.pdf',
      IAL_BUSINESS + 'wbs14-01-rms-20240307.pdf',
    ],
    '2023-10': [
      IAL_BUSINESS + 'wbs14-01-que-20231025.pdf',
      IAL_BUSINESS + 'wbs14-01-rms-20240118.pdf',
    ],
    '2023-06': [
      IAL_BUSINESS + 'wbs14-01-que-20230613.pdf',
      IAL_BUSINESS + 'wbs14-01-rms-20230817.pdf',
    ],
    '2023-01': [
      IAL_BUSINESS_OLD + 'wbs14-01-que-20230119.pdf',
      IAL_BUSINESS_OLD + 'wbs14-01-rms-20230302.pdf',
    ],
    '2022-10': [
      IAL_BUSINESS_OLD + 'wbs14-01-que-20221026.pdf',
      IAL_BUSINESS_OLD + 'wbs14-01-rms-20230112.pdf',
    ],
    '2022-06': [
      IAL_BUSINESS_OLD + 'wbs14-01-que-20220609.pdf',
      IAL_BUSINESS_OLD + 'wbs14-01-rms-20220818.pdf',
    ],
    '2022-01': [
      IAL_BUSINESS_OLD + 'WBS14_01_que_20220121.pdf',
      IAL_BUSINESS_OLD + 'WBS14_01_rms_20220303.pdf',
    ],
    '2021-10': [
      IAL_BUSINESS_OLD + 'WBS14_01_que_20211027.pdf',
      IAL_BUSINESS_OLD + 'WBS14_01_rms_20220113.pdf',
    ],
    '2021-06': [
      IAL_BUSINESS_OLD + 'WBS14_01_que_20210504.pdf',
      IAL_BUSINESS_OLD + 'WBS14_01_rms_20210604.pdf',
    ],
    '2021-01': [
      IAL_BUSINESS_OLD + 'WBS14_01_que_20210304.pdf',
      IAL_BUSINESS_OLD + 'WBS14_01_msc_20210304.pdf',
    ],
    '2020-10': [
      IAL_BUSINESS_OLD + 'WBS14_01_que_20201009.pdf',
      IAL_BUSINESS_OLD + 'WBS14_01_msc_20210113.pdf',
    ],
  },
  wch11: {
    '2025-10': [
      IAL_CHEMISTRY + 'wch11-01-que-20251010.pdf',
      IAL_CHEMISTRY + 'wch11-01-rms-20260122.pdf',
    ],
    '2025-06': [
      IAL_CHEMISTRY + 'wch11-01-que-20250508.pdf',
      IAL_CHEMISTRY + 'wch11-01-rms-20250814.pdf',
    ],
    '2025-01': [
      IAL_CHEMISTRY + 'wch11-01-que-20250110.pdf',
      IAL_CHEMISTRY + 'wch11-01-rms-20250306.pdf',
    ],
    '2024-10': [
      IAL_CHEMISTRY + 'wch11-01-que-20241010.pdf',
      IAL_CHEMISTRY + 'wch11-01-rms-20250116.pdf',
    ],
    '2024-06': [
      IAL_CHEMISTRY + 'wch11-01-que-20240509.pdf',
      IAL_CHEMISTRY + 'wch11-01-rms-20240815.pdf',
    ],
    '2024-01': [
      IAL_CHEMISTRY + 'wch11-01-que-20240111.pdf',
      IAL_CHEMISTRY + 'wch11-01-rms-20240307.pdf',
    ],
    '2023-10': [
      IAL_CHEMISTRY + 'wch11-01-que-20231011.pdf',
      IAL_CHEMISTRY + 'wch11-01-rms-20240118.pdf',
    ],
    '2023-01': [
      IAL_CHEMISTRY_OLD + 'wch11-01-que-20230112.pdf',
      IAL_CHEMISTRY_OLD + 'wch11-01-rms-20230302.pdf',
    ],
    '2022-10': [
      IAL_CHEMISTRY_OLD + 'wch11-01-que-20221012.pdf',
      IAL_CHEMISTRY_OLD + 'wch11-01-rms-20230112.pdf',
    ],
    '2022-06': [
      IAL_CHEMISTRY_OLD + 'wch11-01-que-20220511.pdf',
      IAL_CHEMISTRY_OLD + 'wch11-01-rms-20220818.pdf',
    ],
    '2022-01': [
      IAL_CHEMISTRY_OLD + 'WCH11_01_que_20220113.pdf',
      IAL_CHEMISTRY_OLD + 'WCH11_01_rms_20220303.pdf',
    ],
    '2021-10': [
      IAL_CHEMISTRY_OLD + 'WCH11_01_que_20211006.pdf',
      IAL_CHEMISTRY_OLD + 'WCH11_01_rms_20220113.pdf',
    ],
    '2021-06': [
      IAL_CHEMISTRY_OLD + 'WCH11_01_que_20210420.pdf',
      IAL_CHEMISTRY_OLD + 'WCH11_01_rms_20210604.pdf',
    ],
    '2021-01': [
      IAL_CHEMISTRY_OLD + 'WCH11_01_que_20210304.pdf',
      IAL_CHEMISTRY_OLD + 'WCH11_01_msc_20210304.pdf',
    ],
    '2020-10': [
      IAL_CHEMISTRY_OLD + 'WCH11_01_que_20201007.pdf',
      IAL_CHEMISTRY_OLD + 'WCH11_01_msc_20210113.pdf',
    ],
    '2020-01': [
      IAL_CHEMISTRY_OLD + 'WCH11_01_que_20200305.pdf',
      IAL_CHEMISTRY_OLD + 'WCH11_01_rms_20200305.pdf',
    ],
  },
  wch12: {
    '2025-10': [
      IAL_CHEMISTRY + 'wch12-01-que-20251014.pdf',
      IAL_CHEMISTRY + 'wch12-01-rms-20260122.pdf',
    ],
    '2025-06': [
      IAL_CHEMISTRY + 'wch12-01-que-20250513.pdf',
      IAL_CHEMISTRY + 'wch12-01-rms-20250814.pdf',
    ],
    '2025-01': [
      IAL_CHEMISTRY + 'wch12-01-que-20250115.pdf',
      IAL_CHEMISTRY + 'wch12-01-rms-20250306.pdf',
    ],
    '2024-10': [
      IAL_CHEMISTRY + 'wch12-01-que-20241015.pdf',
      IAL_CHEMISTRY + 'wch12-01-rms-20250116.pdf',
    ],
    '2024-06': [
      IAL_CHEMISTRY + 'wch12-01-que-20240702.pdf',
      IAL_CHEMISTRY + 'wch12-01-rms-20240815.pdf',
    ],
    '2024-01': [
      IAL_CHEMISTRY + 'wch12-01-que-20240117.pdf',
      IAL_CHEMISTRY + 'wch12-01-rms-20240307.pdf',
    ],
    '2023-10': [
      IAL_CHEMISTRY + 'wch12-01-que-20231014.pdf',
      IAL_CHEMISTRY + 'wch12-01-rms-20240118.pdf',
    ],
    '2023-06': [
      IAL_CHEMISTRY + 'wch12-01-que-20230516.pdf',
      IAL_CHEMISTRY + 'wch12-01-rms-20230817.pdf',
    ],
    '2023-01': [
      IAL_CHEMISTRY_OLD + 'wch12-01-que-20230117.pdf',
      IAL_CHEMISTRY_OLD + 'wch12-01-rms-20230302.pdf',
    ],
    '2022-10': [
      IAL_CHEMISTRY_OLD + 'wch12-01-que-20221015.pdf',
      IAL_CHEMISTRY_OLD + 'wch12-01-rms-20230112.pdf',
    ],
    '2022-06': [
      IAL_CHEMISTRY_OLD + 'wch12-01-que-20220519.pdf',
      IAL_CHEMISTRY_OLD + 'wch12-01-rms-20220818.pdf',
    ],
    '2022-01': [
      IAL_CHEMISTRY_OLD + 'WCH12_01_que_20220118.pdf',
      IAL_CHEMISTRY_OLD + 'WCH12_01_rms_20220303.pdf',
    ],
    '2021-10': [
      IAL_CHEMISTRY_OLD + 'WCH12_01_que_20211009.pdf',
      IAL_CHEMISTRY_OLD + 'WCH12_01_rms_20220113.pdf',
    ],
    '2021-06': [
      IAL_CHEMISTRY_OLD + 'WCH12_01_que_20210426.pdf',
      IAL_CHEMISTRY_OLD + 'WCH12_01_rms_20210604.pdf',
    ],
    '2021-01': [
      IAL_CHEMISTRY_OLD + 'WCH12_01_que_20210304.pdf',
      IAL_CHEMISTRY_OLD + 'WCH12_01_msc_20210304.pdf',
    ],
    '2020-10': [
      IAL_CHEMISTRY_OLD + 'WCH12_01_que_20201010.pdf',
      IAL_CHEMISTRY_OLD + 'WCH12_01_msc_20210113.pdf',
    ],
    '2020-01': [
      IAL_CHEMISTRY_OLD + 'WCH12_01_que_20200305.pdf',
      IAL_CHEMISTRY_OLD + 'WCH12_01_rms_20200305.pdf',
    ],
  },
  wch13: {
    '2025-10': [
      IAL_CHEMISTRY + 'wch13-01-que-20251021.pdf',
      IAL_CHEMISTRY + 'wch13-01-rms-20260122.pdf',
    ],
    '2025-06': [
      IAL_CHEMISTRY + 'wch13-01-que-20250524.pdf',
      IAL_CHEMISTRY + 'wch13-01-rms-20250814.pdf',
    ],
    '2025-01': [
      IAL_CHEMISTRY + 'wch13-01-que-20250124.pdf',
      IAL_CHEMISTRY + 'wch13-01-rms-20250306.pdf',
    ],
    '2024-10': [
      IAL_CHEMISTRY + 'wch13-01-que-20241018.pdf',
      IAL_CHEMISTRY + 'wch13-01-rms-20250116.pdf',
    ],
    '2024-06': [
      IAL_CHEMISTRY + 'wch13-01-que-20240525.pdf',
      IAL_CHEMISTRY + 'wch13-01-rms-20240815.pdf',
    ],
    '2024-01': [
      IAL_CHEMISTRY + 'wch13-01-que-20240123.pdf',
      IAL_CHEMISTRY + 'wch13-01-rms-20240307.pdf',
    ],
    '2023-10': [
      IAL_CHEMISTRY + 'wch13-01-que-20231018.pdf',
      IAL_CHEMISTRY + 'wch13-01-rms-20240118.pdf',
    ],
    '2023-06': [
      IAL_CHEMISTRY + 'wch13-01-que-20230527.pdf',
      IAL_CHEMISTRY + 'wch13-01-rms-20230817.pdf',
    ],
    '2023-01': [
      IAL_CHEMISTRY_OLD + 'wch13-01-que-20230120.pdf',
      IAL_CHEMISTRY_OLD + 'wch13-01-rms-20230302.pdf',
    ],
    '2022-10': [
      IAL_CHEMISTRY_OLD + 'wch13-01-que-20221019.pdf',
      IAL_CHEMISTRY_OLD + 'wch13-01-rms-20230112.pdf',
    ],
    '2022-06': [
      IAL_CHEMISTRY_OLD + 'wch13-01-que-20220524.pdf',
      IAL_CHEMISTRY_OLD + 'wch13-01-rms-20220818.pdf',
    ],
    '2022-01': [
      IAL_CHEMISTRY_OLD + 'WCH13_01_que_20220125.pdf',
      IAL_CHEMISTRY_OLD + 'WCH13_01_rms_20220303.pdf',
    ],
    '2021-10': [
      IAL_CHEMISTRY_OLD + 'WCH13_01_que_20211014.pdf',
      IAL_CHEMISTRY_OLD + 'WCH13_01_rms_20220113.pdf',
    ],
    '2021-06': [
      IAL_CHEMISTRY_OLD + 'WCH13_01_que_20210430.pdf',
      IAL_CHEMISTRY_OLD + 'WCH13_01_rms_20210604.pdf',
    ],
    '2021-01': [
      IAL_CHEMISTRY_OLD + 'WCH13_01_que_20210304.pdf',
      IAL_CHEMISTRY_OLD + 'WCH13_01_msc_20210304.pdf',
    ],
    '2020-10': [
      IAL_CHEMISTRY_OLD + 'WCH13_01_que_20201015.pdf',
      IAL_CHEMISTRY_OLD + 'WCH13_01_msc_20210113.pdf',
    ],
    '2020-01': [
      IAL_CHEMISTRY_OLD + 'WCH13_01_que_20200305.pdf',
      IAL_CHEMISTRY_OLD + 'WCH13_01_rms_20200305.pdf',
    ],
  },
  wch14: {
    '2025-10': [
      IAL_CHEMISTRY + 'wch14-01-que-20251023.pdf',
      IAL_CHEMISTRY + 'wch14-01-rms-20260122.pdf',
    ],
    '2025-06': [
      IAL_CHEMISTRY + 'wch14-01-que-20250529.pdf',
      IAL_CHEMISTRY + 'wch14-01-rms-20250814.pdf',
    ],
    '2025-01': [
      IAL_CHEMISTRY + 'wch14-01-que-20250109.pdf',
      IAL_CHEMISTRY + 'wch14-01-rms-20250306.pdf',
    ],
    '2024-10': [
      IAL_CHEMISTRY + 'wch14-01-que-20241023.pdf',
      IAL_CHEMISTRY + 'wch14-01-rms-20250116.pdf',
    ],
    '2024-06': [
      IAL_CHEMISTRY + 'wch14-01-que-20240530.pdf',
      IAL_CHEMISTRY + 'wch14-01-rms-20240815.pdf',
    ],
    '2024-01': [
      IAL_CHEMISTRY + 'wch14-01-que-20240109.pdf',
      IAL_CHEMISTRY + 'wch14-01-rms-20240307.pdf',
    ],
    '2023-10': [
      IAL_CHEMISTRY + 'wch14-01-que-20231021.pdf',
      IAL_CHEMISTRY + 'wch14-01-rms-20240118.pdf',
    ],
    '2023-06': [
      IAL_CHEMISTRY + 'wch14-01-que-20230603.pdf',
      IAL_CHEMISTRY + 'wch14-01-rms-20230817.pdf',
    ],
    '2023-01': [
      IAL_CHEMISTRY_OLD + 'wch14-01-que-20230110.pdf',
      IAL_CHEMISTRY_OLD + 'wch14-01-rms-20230302.pdf',
    ],
    '2022-10': [
      IAL_CHEMISTRY_OLD + 'wch14-01-que-20221022.pdf',
      IAL_CHEMISTRY_OLD + 'wch14-01-rms-20230112.pdf',
    ],
    '2022-06': [
      IAL_CHEMISTRY_OLD + 'wch14-01-que-20220602.pdf',
      IAL_CHEMISTRY_OLD + 'wch14-01-rms-20220818.pdf',
    ],
    '2022-01': [
      IAL_CHEMISTRY_OLD + 'WCH14_01_que_20220108.pdf',
      IAL_CHEMISTRY_OLD + 'WCH14_01_rms_20220303.pdf',
    ],
    '2021-10': [
      IAL_CHEMISTRY_OLD + 'WCH14_01_que_20211019.pdf',
      IAL_CHEMISTRY_OLD + 'WCH14_01_rms_20220113.pdf',
    ],
    '2021-06': [
      IAL_CHEMISTRY_OLD + 'WCH14_01_que_20210421.pdf',
      IAL_CHEMISTRY_OLD + 'WCH14_01_rms_20210604.pdf',
    ],
    '2021-01': [
      IAL_CHEMISTRY_OLD + 'WCH14_01_que_20210304.pdf',
      IAL_CHEMISTRY_OLD + 'WCH14_01_msc_20210304.pdf',
    ],
    '2020-10': [
      IAL_CHEMISTRY_OLD + 'WCH14_01_que_20201020.pdf',
      IAL_CHEMISTRY_OLD + 'WCH14_01_msc_20210113.pdf',
    ],
  },
  wch15: {
    '2025-10': [
      IAL_CHEMISTRY + 'wch15-01-que-20251025.pdf',
      IAL_CHEMISTRY + 'wch15-01-rms-20260122.pdf',
    ],
    '2025-06': [
      IAL_CHEMISTRY + 'wch15-01-que-20250603.pdf',
      IAL_CHEMISTRY + 'wch15-01-rms-20250814.pdf',
    ],
    '2025-01': [
      IAL_CHEMISTRY + 'wch15-01-que-20250118.pdf',
      IAL_CHEMISTRY + 'wch15-01-rms-20250306.pdf',
    ],
    '2024-10': [
      IAL_CHEMISTRY + 'wch15-01-que-20241026.pdf',
      IAL_CHEMISTRY + 'wch15-01-rms-20250116.pdf',
    ],
    '2024-06': [
      IAL_CHEMISTRY + 'wch15-01-que-20240604.pdf',
      IAL_CHEMISTRY + 'wch15-01-rms-20240815.pdf',
    ],
    '2024-01': [
      IAL_CHEMISTRY + 'wch15-01-que-20240113.pdf',
      IAL_CHEMISTRY + 'wch15-01-rms-20240307.pdf',
    ],
    '2023-10': [
      IAL_CHEMISTRY + 'wch15-01-que-20231025.pdf',
      IAL_CHEMISTRY + 'wch15-01-rms-20240118.pdf',
    ],
    '2023-06': [
      IAL_CHEMISTRY + 'wch15-01-que-20230608.pdf',
      IAL_CHEMISTRY + 'wch15-01-rms-20230817.pdf',
    ],
    '2023-01': [
      IAL_CHEMISTRY_OLD + 'wch15-01-que-20230113.pdf',
      IAL_CHEMISTRY_OLD + 'wch15-01-rms-20230302.pdf',
    ],
    '2022-10': [
      IAL_CHEMISTRY_OLD + 'wch15-01-que-20221026.pdf',
      IAL_CHEMISTRY_OLD + 'wch15-01-rms-20230112.pdf',
    ],
    '2022-06': [
      IAL_CHEMISTRY_OLD + 'wch15-01-que-20220610.pdf',
      IAL_CHEMISTRY_OLD + 'wch15-01-rms-20220818.pdf',
    ],
    '2022-01': [
      IAL_CHEMISTRY_OLD + 'WCH15_01_que_20220115.pdf',
      IAL_CHEMISTRY_OLD + 'WCH15_01_rms_20220303.pdf',
    ],
    '2021-10': [
      IAL_CHEMISTRY_OLD + 'WCH15_01_que_20211022.pdf',
      IAL_CHEMISTRY_OLD + 'WCH15_01_rms_20220113.pdf',
    ],
    '2021-06': [
      IAL_CHEMISTRY_OLD + 'WCH15_01_que_20210428.pdf',
      IAL_CHEMISTRY_OLD + 'WCH15_01_rms_20210604.pdf',
    ],
    '2021-01': [
      IAL_CHEMISTRY_OLD + 'WCH15_01_que_20210304.pdf',
      IAL_CHEMISTRY_OLD + 'WCH15_01_msc_20210304.pdf',
    ],
    '2020-10': [
      IAL_CHEMISTRY_OLD + 'WCH15_01_que_20201023.pdf',
      IAL_CHEMISTRY_OLD + 'WCH15_01_msc_20210113.pdf',
    ],
  },
  wch16: {
    '2025-10': [
      IAL_CHEMISTRY + 'wch16-01-que-20251101.pdf',
      IAL_CHEMISTRY + 'wch16-01-rms-20260122.pdf',
    ],
    '2025-06': [
      IAL_CHEMISTRY + 'wch16-01-que-20250614.pdf',
      IAL_CHEMISTRY + 'wch16-01-rms-20250814.pdf',
    ],
    '2025-01': [
      IAL_CHEMISTRY + 'wch16-01-que-20250123.pdf',
      IAL_CHEMISTRY + 'wch16-01-rms-20250306.pdf',
    ],
    '2024-10': [
      IAL_CHEMISTRY + 'wch16-01-que-20241031.pdf',
      IAL_CHEMISTRY + 'wch16-01-rms-20250116.pdf',
    ],
    '2024-06': [
      IAL_CHEMISTRY + 'wch16-01-que-20240615.pdf',
      IAL_CHEMISTRY + 'wch16-01-rms-20240815.pdf',
    ],
    '2024-01': [
      IAL_CHEMISTRY + 'wch16-01-que-20240119.pdf',
      IAL_CHEMISTRY + 'wch16-01-rms-20240307.pdf',
    ],
    '2023-06': [
      IAL_CHEMISTRY + 'wch16-01-que-20230613.pdf',
      IAL_CHEMISTRY + 'wch16-01-rms-20230817.pdf',
    ],
    '2023-01': [
      IAL_CHEMISTRY_OLD + 'wch16-01-que-20230119.pdf',
      IAL_CHEMISTRY_OLD + 'wch16-01-rms-20230302.pdf',
    ],
    '2022-10': [
      IAL_CHEMISTRY_OLD + 'wch16-01-que-20221028.pdf',
      IAL_CHEMISTRY_OLD + 'wch16-01-rms-20230112.pdf',
    ],
    '2022-06': [
      IAL_CHEMISTRY_OLD + 'wch16-01-que-20220615.pdf',
      IAL_CHEMISTRY_OLD + 'wch16-01-rms-20220818.pdf',
    ],
    '2021-10': [
      IAL_CHEMISTRY_OLD + 'WCH16_01_que_20211027.pdf',
      IAL_CHEMISTRY_OLD + 'WCH16_01_rms_20220113.pdf',
    ],
    '2021-06': [
      IAL_CHEMISTRY_OLD + 'WCH16_01_que_20210505.pdf',
      IAL_CHEMISTRY_OLD + 'WCH16_01_rms_20210604.pdf',
    ],
    '2021-01': [
      IAL_CHEMISTRY_OLD + 'WCH16_01_que_20210304.pdf',
      IAL_CHEMISTRY_OLD + 'WCH16_01_msc_20210304.pdf',
    ],
    '2020-10': [
      IAL_CHEMISTRY_OLD + 'WCH16_01_que_20201028.pdf',
      IAL_CHEMISTRY_OLD + 'WCH16_01_msc_20210113.pdf',
    ],
  },
  wec11: {
    '2025-10': [
      IAL_ECONOMICS + 'wec11-01-que-20251011.pdf',
      IAL_ECONOMICS + 'wec11-01-rms-20260122.pdf',
    ],
    '2025-06': [
      IAL_ECONOMICS + 'wec11-01-que-20250509.pdf',
      IAL_ECONOMICS + 'wec11-01-rms-20250814.pdf',
    ],
    '2025-01': [
      IAL_ECONOMICS + 'wec11-01-que-20250109.pdf',
      IAL_ECONOMICS + 'wec11-01-rms-20250306.pdf',
    ],
    '2024-10': [
      IAL_ECONOMICS + 'wec11-01-que-20241011.pdf',
      IAL_ECONOMICS + 'wec11-01-rms-20250116.pdf',
    ],
    '2024-06': [
      IAL_ECONOMICS + 'wec11-01-que-20240510.pdf',
      IAL_ECONOMICS + 'wec11-01-rms-20240815.pdf',
    ],
    '2024-01': [
      IAL_ECONOMICS + 'wec11-01-que-20240110.pdf',
      IAL_ECONOMICS + 'wec11-01-rms-20240307.pdf',
    ],
    '2023-10': [
      IAL_ECONOMICS + 'wec11-01-que-20231012.pdf',
      IAL_ECONOMICS + 'wec11-01-rms-20240118.pdf',
    ],
    '2023-06': [
      IAL_ECONOMICS + 'wec11-01-que-20230510.pdf',
      IAL_ECONOMICS + 'wec11-01-rms-20230817.pdf',
    ],
    '2023-01': [
      IAL_ECONOMICS_OLD + 'wec11-01-que-20230111.pdf',
      IAL_ECONOMICS_OLD + 'wec11-01-rms-20230302.pdf',
    ],
    '2022-10': [
      IAL_ECONOMICS_OLD + 'wec11-01-que-20221013.pdf',
      IAL_ECONOMICS_OLD + 'wec11-01-rms-20230112.pdf',
    ],
    '2022-06': [
      IAL_ECONOMICS_OLD + 'wec11-01-que-20220512.pdf',
      IAL_ECONOMICS_OLD + 'wec11-01-rms-20220818.pdf',
    ],
    '2022-01': [
      IAL_ECONOMICS_OLD + 'WEC11_01_que_20220114.pdf',
      IAL_ECONOMICS_OLD + 'WEC11_01_rms_20220303.pdf',
    ],
    '2021-10': [
      IAL_ECONOMICS_OLD + 'WEC11_01_que_20211007.pdf',
      IAL_ECONOMICS_OLD + 'WEC11_01_rms_20220113.pdf',
    ],
    '2021-06': [
      IAL_ECONOMICS_OLD + 'WEC11_01_que_20210426.pdf',
      IAL_ECONOMICS_OLD + 'WEC11_01_rms_20210604.pdf',
    ],
    '2021-01': [
      IAL_ECONOMICS_OLD + 'WEC11_01_que_20210304.pdf',
      IAL_ECONOMICS_OLD + 'WEC11_01_msc_20210304.pdf',
    ],
    '2020-10': [
      IAL_ECONOMICS_OLD + 'WEC11_01_que_20201016.pdf',
      IAL_ECONOMICS_OLD + 'WEC11_01_msc_20210113.pdf',
    ],
    '2020-01': [
      IAL_ECONOMICS_OLD + 'WEC11_01_que_20200305.pdf',
      IAL_ECONOMICS_OLD + 'WEC11_01_rms_20200305.pdf',
    ],
  },
  wec12: {
    '2025-06': [
      IAL_ECONOMICS + 'wec12-01-que-20250515.pdf',
      IAL_ECONOMICS + 'wec12-01-rms-20250814.pdf',
    ],
    '2025-01': [
      IAL_ECONOMICS + 'wec12-01-que-20250111.pdf',
      IAL_ECONOMICS + 'wec12-01-rms-20250306.pdf',
    ],
    '2024-10': [
      IAL_ECONOMICS + 'wec12-01-que-20241017.pdf',
      IAL_ECONOMICS + 'wec12-01-rms-20250116.pdf',
    ],
    '2024-06': [
      IAL_ECONOMICS + 'wec12-01-que-20240516.pdf',
      IAL_ECONOMICS + 'wec12-01-rms-20240815.pdf',
    ],
    '2024-01': [
      IAL_ECONOMICS + 'wec12-01-que-20240120.pdf',
      IAL_ECONOMICS + 'wec12-01-rms-20240307.pdf',
    ],
    '2023-10': [
      IAL_ECONOMICS + 'wec12-01-que-20231018.pdf',
      IAL_ECONOMICS + 'wec12-01-rms-20240118.pdf',
    ],
    '2023-06': [
      IAL_ECONOMICS + 'wec12-01-que-20230516.pdf',
      IAL_ECONOMICS + 'wec12-01-rms-20230817.pdf',
    ],
    '2023-01': [
      IAL_ECONOMICS_OLD + 'wec12-01-que-20230118.pdf',
      IAL_ECONOMICS_OLD + 'wec12-01-rms-20230302.pdf',
    ],
    '2022-10': [
      IAL_ECONOMICS_OLD + 'wec12-01-que-20221019.pdf',
      IAL_ECONOMICS_OLD + 'wec12-01-rms-20230112.pdf',
    ],
    '2022-06': [
      IAL_ECONOMICS_OLD + 'wec12-01-que-20220520.pdf',
      IAL_ECONOMICS_OLD + 'wec12-01-rms-20220818.pdf',
    ],
    '2021-06': [
      IAL_ECONOMICS_OLD + 'WEC12_01_que_20210429.pdf',
      IAL_ECONOMICS_OLD + 'wec12-01-rms-20210604.pdf',
    ],
  },
  wec13: {
    '2025-06': [
      IAL_ECONOMICS + 'wec13-01-que-20250528.pdf',
      IAL_ECONOMICS + 'wec13-01-rms-20250814.pdf',
    ],
    '2025-01': [
      IAL_ECONOMICS + 'wec13-01-que-20250114.pdf',
      IAL_ECONOMICS + 'wec13-01-rms-20250306.pdf',
    ],
    '2024-10': [
      IAL_ECONOMICS + 'wec13-01-que-20241025.pdf',
      IAL_ECONOMICS + 'wec13-01-rms-20250116.pdf',
    ],
    '2024-06': [
      IAL_ECONOMICS + 'wec13-01-que-20240529.pdf',
      IAL_ECONOMICS + 'wec13-01-rms-20240815.pdf',
    ],
    '2024-01': [
      IAL_ECONOMICS + 'wec13-01-que-20240117.pdf',
      IAL_ECONOMICS + 'wec13-01-rms-20240307.pdf',
    ],
    '2023-10': [
      IAL_ECONOMICS + 'wec13-01-que-20231021.pdf',
      IAL_ECONOMICS + 'wec13-01-rms-20240118.pdf',
    ],
    '2023-06': [
      IAL_ECONOMICS + 'wec13-01-que-20230602.pdf',
      IAL_ECONOMICS + 'wec13-01-rms-20230817.pdf',
    ],
    '2023-01': [
      IAL_ECONOMICS_OLD + 'wec13-01-que-20230113.pdf',
      IAL_ECONOMICS_OLD + 'wec13-01-rms-20230302.pdf',
    ],
    '2022-10': [
      IAL_ECONOMICS_OLD + 'wec13-01-que-20221022.pdf',
      IAL_ECONOMICS_OLD + 'wec13-01-rms-20230112.pdf',
    ],
    '2022-06': [
      IAL_ECONOMICS_OLD + 'wec13-01-que-20220601.pdf',
      IAL_ECONOMICS_OLD + 'wec13-01-rms-20220818.pdf',
    ],
    '2020-01': [
      IAL_ECONOMICS_OLD + 'WEC13_01_que_20200305.pdf',
      IAL_ECONOMICS_OLD + 'wec13-01-rms-20200305.pdf',
    ],
  },
  wec14: {
    '2025-10': [
      IAL_ECONOMICS + 'wec14-01-que-20251031.pdf',
      IAL_ECONOMICS + 'wec14-01-rms-20260122.pdf',
    ],
    '2025-06': [
      IAL_ECONOMICS + 'wec14-01-que-20250604.pdf',
      IAL_ECONOMICS + 'wec14-01-rms-20250814.pdf',
    ],
    '2025-01': [
      IAL_ECONOMICS + 'wec14-01-que-20250118.pdf',
      IAL_ECONOMICS + 'wec14-01-rms-20250306.pdf',
    ],
    '2024-10': [
      IAL_ECONOMICS + 'wec14-01-que-20241031.pdf',
      IAL_ECONOMICS + 'wec14-01-rms-20250116.pdf',
    ],
    '2024-06': [
      IAL_ECONOMICS + 'wec14-01-que-20240605.pdf',
      IAL_ECONOMICS + 'wec14-01-rms-20240815.pdf',
    ],
    '2024-01': [
      IAL_ECONOMICS + 'wec14-01-que-20240113.pdf',
      IAL_ECONOMICS + 'wec14-01-rms-20240307.pdf',
    ],
    '2023-10': [
      IAL_ECONOMICS + 'wec14-01-que-20231026.pdf',
      IAL_ECONOMICS + 'wec14-01-rms-20240118.pdf',
    ],
    '2023-06': [
      IAL_ECONOMICS + 'wec14-01-que-20230614.pdf',
      IAL_ECONOMICS + 'wec14-01-rms-20230817.pdf',
    ],
    '2023-01': [
      IAL_ECONOMICS_OLD + 'wec14-01-que-20230120.pdf',
      IAL_ECONOMICS_OLD + 'wec14-01-rms-20230302.pdf',
    ],
    '2022-10': [
      IAL_ECONOMICS_OLD + 'wec14-01-que-20221027.pdf',
      IAL_ECONOMICS_OLD + 'wec14-01-rms-20230112.pdf',
    ],
    '2022-06': [
      IAL_ECONOMICS_OLD + 'wec14-01-que-20220610.pdf',
      IAL_ECONOMICS_OLD + 'wec14-01-rms-20220818.pdf',
    ],
    '2021-10': [
      IAL_ECONOMICS_OLD + 'WEC14_01_que_20211028.pdf',
      IAL_ECONOMICS_OLD + 'WEC14_01_rms_20220113.pdf',
    ],
    '2021-06': [
      IAL_ECONOMICS_OLD + 'WEC14_01_que_20210504.pdf',
      IAL_ECONOMICS_OLD + 'WEC14_01_rms_20210604.pdf',
    ],
    '2021-01': [
      IAL_ECONOMICS_OLD + 'WEC14_01_que_20210304.pdf',
      IAL_ECONOMICS_OLD + 'WEC14_01_msc_20210304.pdf',
    ],
    '2020-10': [
      IAL_ECONOMICS_OLD + 'WEC14_01_que_20201013.pdf',
      IAL_ECONOMICS_OLD + 'WEC14_01_msc_20210113.pdf',
    ],
  },
  wfm01: {
    '2025-06': [
      IAL_MATHEMATICS + 'wfm01-01-que-20250523.pdf',
      IAL_MATHEMATICS + 'wfm01-01-rms-20250814.pdf',
    ],
    '2025-01': [
      IAL_MATHEMATICS + 'wfm01-01-que-20250115.pdf',
      IAL_MATHEMATICS + 'wfm01-01-rms-20250306.pdf',
    ],
    '2024-06': [
      IAL_MATHEMATICS + 'wfm01-01-que-20240524.pdf',
      IAL_MATHEMATICS + 'wfm01-01-rms-20240815.pdf',
    ],
    '2024-01': [
      IAL_MATHEMATICS + 'wfm01-01-que-20240113.pdf',
      IAL_MATHEMATICS + 'wfm01-01-rms-20240307.pdf',
    ],
    '2023-06': [
      IAL_MATHEMATICS + 'wfm01-01-que-20230531.pdf',
      IAL_MATHEMATICS + 'wfm01-01-rms-20230817.pdf',
    ],
    '2023-01': [
      IAL_MATHEMATICS_OLD + 'wfm01-01-que-20230112.pdf',
      IAL_MATHEMATICS_OLD + 'wfm01-01-rms-20230302.pdf',
    ],
    '2022-06': [
      IAL_MATHEMATICS_OLD + 'wfm01-01-que-20220524.pdf',
      IAL_MATHEMATICS_OLD + 'wfm01-01-rms-20220818.pdf',
    ],
    '2022-01': [
      IAL_MATHEMATICS_OLD + 'WFM01_01_que_20220115.pdf',
      IAL_MATHEMATICS_OLD + 'WFM01_01_rms_20220303.pdf',
    ],
    '2021-10': [
      IAL_MATHEMATICS_OLD + 'WFM01_01_que_20211015.pdf',
      IAL_MATHEMATICS_OLD + 'WFM01_01_rms_20220113.pdf',
    ],
    '2021-01': [
      IAL_MATHEMATICS_OLD + 'WFM01_01_que_20210304.pdf',
      IAL_MATHEMATICS_OLD + 'WFM01_01_msc_20210304.pdf',
    ],
  },
  wfm02: {
    '2025-06': [
      IAL_MATHEMATICS + 'wfm02-01-que-20250604.pdf',
      IAL_MATHEMATICS + 'wfm02-01-rms-20250814.pdf',
    ],
    '2025-01': [
      IAL_MATHEMATICS + 'wfm02-01-que-20250121.pdf',
      IAL_MATHEMATICS + 'wfm02-01-rms-20250306.pdf',
    ],
    '2024-06': [
      IAL_MATHEMATICS + 'wfm02-01-que-20240605.pdf',
      IAL_MATHEMATICS + 'wfm02-01-rms-20240815.pdf',
    ],
    '2024-01': [
      IAL_MATHEMATICS + 'wfm02-01-que-20240116.pdf',
      IAL_MATHEMATICS + 'wfm02-01-rms-20240307.pdf',
    ],
    '2023-06': [
      IAL_MATHEMATICS + 'wfm02-01-que-20230609.pdf',
      IAL_MATHEMATICS + 'wfm02-01-rms-20230817.pdf',
    ],
    '2023-01': [
      IAL_MATHEMATICS_OLD + 'wfm02-01-que-20230119.pdf',
      IAL_MATHEMATICS_OLD + 'wfm02-01-rms-20230302.pdf',
    ],
    '2022-06': [
      IAL_MATHEMATICS_OLD + 'wfm02-01-que-20220608.pdf',
      IAL_MATHEMATICS_OLD + 'wfm02-01-rms-20220818.pdf',
    ],
    '2021-06': [
      IAL_MATHEMATICS_OLD + 'WFM02_01_que_20210427.pdf',
      IAL_MATHEMATICS_OLD + 'WFM02_01_rms_20210604.pdf',
    ],
    '2021-01': [
      IAL_MATHEMATICS_OLD + 'WFM02_01_que_20210304.pdf',
      IAL_MATHEMATICS_OLD + 'WFM02_01_msc_20210304.pdf',
    ],
    '2020-10': [
      IAL_MATHEMATICS_OLD + 'WFM02_01_que_20201010.pdf',
      IAL_MATHEMATICS_OLD + 'WFM02_01_msc_20210113.pdf',
    ],
  },
  wfm03: {
    '2025-06': [
      IAL_MATHEMATICS + 'wfm03-01-que-20250611.pdf',
      IAL_MATHEMATICS + 'wfm03-01-rms-20250814.pdf',
    ],
    '2025-01': [
      IAL_MATHEMATICS + 'wfm03-01-que-20250125.pdf',
      IAL_MATHEMATICS + 'wfm03-01-rms-20250306.pdf',
    ],
    '2024-06': [
      IAL_MATHEMATICS + 'wfm03-01-que-20240612.pdf',
      IAL_MATHEMATICS + 'wfm03-01-rms-20240815.pdf',
    ],
    '2024-01': [
      IAL_MATHEMATICS + 'wfm03-01-que-20240123.pdf',
      IAL_MATHEMATICS + 'wfm03-01-rms-20240307.pdf',
    ],
    '2023-06': [
      IAL_MATHEMATICS + 'wfm03-01-que-20230616.pdf',
      IAL_MATHEMATICS + 'wfm03-01-rms-20230817.pdf',
    ],
    '2023-01': [
      IAL_MATHEMATICS_OLD + 'wfm03-01-que-20230405-updated.pdf',
      IAL_MATHEMATICS_OLD + 'wfm03-01-rms-20230302-updated.pdf',
    ],
    '2022-06': [
      IAL_MATHEMATICS_OLD + 'wfm03-01-que-20220615.pdf',
      IAL_MATHEMATICS_OLD + 'wfm03-01-rms-20220818.pdf',
    ],
    '2022-01': [
      IAL_MATHEMATICS_OLD + 'WFM03_01_que_20220113.pdf',
      IAL_MATHEMATICS_OLD + 'WFM03_01_rms_20220303.pdf',
    ],
    '2021-10': [
      IAL_MATHEMATICS_OLD + 'wfm03-01-que-20211027.pdf',
      IAL_MATHEMATICS_OLD + 'WFM03_01_rms_20220113.pdf',
    ],
    '2021-06': [
      IAL_MATHEMATICS_OLD + 'WFM03_01_que_20210507.pdf',
      IAL_MATHEMATICS_OLD + 'WFM03_01_rms_20210604.pdf',
    ],
    '2021-01': [
      IAL_MATHEMATICS_OLD + 'WFM03_01_que_20210304.pdf',
      IAL_MATHEMATICS_OLD + 'WFM03_01_msc_20210304.pdf',
    ],
  },
  wma11: {
    '2025-10': [
      IAL_MATHEMATICS + 'wma11-01-que-20251010.pdf',
      IAL_MATHEMATICS + 'wma11-01-rms-20260122.pdf',
    ],
    '2025-06': [
      IAL_MATHEMATICS + 'wma11-01-que-20250509.pdf',
      IAL_MATHEMATICS + 'wma11-01-rms-20250814.pdf',
    ],
    '2025-01': [
      IAL_MATHEMATICS + 'wma11-01-que-20250110.pdf',
      IAL_MATHEMATICS + 'wma11-01-rms-20250306.pdf',
    ],
    '2024-10': [
      IAL_MATHEMATICS + 'wma11-01-que-20241010.pdf',
      IAL_MATHEMATICS + 'wma11-01-rms-20250116.pdf',
    ],
    '2024-06': [
      IAL_MATHEMATICS + 'wma11-01-que-20240510.pdf',
      IAL_MATHEMATICS + 'wma11-01-rms-20240815.pdf',
    ],
    '2024-01': [
      IAL_MATHEMATICS + 'wma11-01-que-20240110.pdf',
      IAL_MATHEMATICS + 'wma11-01-rms-20240307.pdf',
    ],
    '2023-10': [
      IAL_MATHEMATICS + 'wma11-01-que-20231010.pdf',
      IAL_MATHEMATICS + 'wma11-01-rms-20240118.pdf',
    ],
    '2023-06': [
      IAL_MATHEMATICS + 'wma11-01-que-20230510.pdf',
      IAL_MATHEMATICS + 'wma11-01-rms-20230817.pdf',
    ],
    '2023-01': [
      IAL_MATHEMATICS_OLD + 'wma11-01-que-20230110.pdf',
      IAL_MATHEMATICS_OLD + 'wma11-01-rms-20230302.pdf',
    ],
    '2022-10': [
      IAL_MATHEMATICS_OLD + 'wma11-01-que-20221011.pdf',
      IAL_MATHEMATICS_OLD + 'wma11-01-rms-20230112.pdf',
    ],
    '2022-06': [
      IAL_MATHEMATICS_OLD + 'wma11-01-que-20220513.pdf',
      IAL_MATHEMATICS_OLD + 'wma11-01-rms-20220818.pdf',
    ],
    '2022-01': [
      IAL_MATHEMATICS_OLD + 'WMA11_01_que_20220112.pdf',
      IAL_MATHEMATICS_OLD + 'wma11-01-rms-20220303.pdf',
    ],
    '2021-10': [
      IAL_MATHEMATICS_OLD + 'WMA11_01_que_20211008.pdf',
      IAL_MATHEMATICS_OLD + 'WMA11_01_rms_20220113.pdf',
    ],
    '2021-06': [
      IAL_MATHEMATICS_OLD + 'wma11-01-que-20210422.pdf',
      IAL_MATHEMATICS_OLD + 'WMA11_01_rms_20210604.pdf',
    ],
    '2021-01': [
      IAL_MATHEMATICS_OLD + 'WMA11_01_que_20210304.pdf',
      IAL_MATHEMATICS_OLD + 'wma11-01-msc-20210304.pdf',
    ],
    '2020-10': [
      IAL_MATHEMATICS_OLD + 'WMA11_01_que_20201020.pdf',
      IAL_MATHEMATICS_OLD + 'WMA11_01_msc_20210113.pdf',
    ],
    '2020-01': [
      IAL_MATHEMATICS_OLD + 'wma11-01-que-20200305.pdf',
      IAL_MATHEMATICS_OLD + 'WMA11_01_rms_20200305.pdf',
    ],
  },
  wma12: {
    '2025-10': [
      IAL_MATHEMATICS + 'wma12-01-que-20251016.pdf',
      IAL_MATHEMATICS + 'wma12-01-rms-20260122.pdf',
    ],
    '2025-06': [
      IAL_MATHEMATICS + 'wma12-01-que-20250514.pdf',
      IAL_MATHEMATICS + 'wma12-01-rms-20250814.pdf',
    ],
    '2025-01': [
      IAL_MATHEMATICS + 'wma12-01-que-20250114.pdf',
      IAL_MATHEMATICS + 'wma12-01-rms-20250306.pdf',
    ],
    '2024-10': [
      IAL_MATHEMATICS + 'wma12-01-que-20241016.pdf',
      IAL_MATHEMATICS + 'wma12-01-rms-20250116.pdf',
    ],
    '2024-06': [
      IAL_MATHEMATICS + 'wma12-01-que-20240515.pdf',
      IAL_MATHEMATICS + 'wma12-01-rms-20240815.pdf',
    ],
    '2024-01': [
      IAL_MATHEMATICS + 'wma12-01-que-20240117.pdf',
      IAL_MATHEMATICS + 'wma12-01-rms-20240307.pdf',
    ],
    '2023-10': [
      IAL_MATHEMATICS + 'wma12-01-que-20231014.pdf',
      IAL_MATHEMATICS + 'wma12-01-rms-20240118.pdf',
    ],
    '2023-06': [
      IAL_MATHEMATICS + 'wma12-01-que-20230519.pdf',
      IAL_MATHEMATICS + 'wma12-01-rms-20230817.pdf',
    ],
    '2023-01': [
      IAL_MATHEMATICS_OLD + 'wma12-01-que-20230117.pdf',
      IAL_MATHEMATICS_OLD + 'wma12-01-rms-20230302.pdf',
    ],
    '2022-10': [
      IAL_MATHEMATICS_OLD + 'wma12-01-que-20221015.pdf',
      IAL_MATHEMATICS_OLD + 'wma12-01-rms-20230112.pdf',
    ],
    '2022-06': [
      IAL_MATHEMATICS_OLD + 'wma12-01-que-20220520.pdf',
      IAL_MATHEMATICS_OLD + 'wma12-01-rms-20220818.pdf',
    ],
    '2022-01': [
      IAL_MATHEMATICS_OLD + 'wma12-01-que-20220119.pdf',
      IAL_MATHEMATICS_OLD + 'WMA12_01_rms_20220303.pdf',
    ],
    '2021-10': [
      IAL_MATHEMATICS_OLD + 'WMA12_01_que_20211013.pdf',
      IAL_MATHEMATICS_OLD + 'WMA12_01_rms_20220113.pdf',
    ],
    '2021-06': [
      IAL_MATHEMATICS_OLD + 'wma12-01-que-20210430.pdf',
      IAL_MATHEMATICS_OLD + 'WMA12_01_rms_20210604.pdf',
    ],
    '2021-01': [
      IAL_MATHEMATICS_OLD + 'WMA12_01_que_20210304.pdf',
      IAL_MATHEMATICS_OLD + 'WMA12_01_msc_20210304.pdf',
    ],
    '2020-10': [
      IAL_MATHEMATICS_OLD + 'WMA12_01_que_20201022.pdf',
      IAL_MATHEMATICS_OLD + 'WMA12_01_msc_20210113.pdf',
    ],
    '2020-01': [
      IAL_MATHEMATICS_OLD + 'WMA12_01_que_20200305.pdf',
      IAL_MATHEMATICS_OLD + 'wma12-01-rms-20200305.pdf',
    ],
  },
  wma13: {
    '2025-10': [
      IAL_MATHEMATICS + 'wma13-01-que-20251022.pdf',
      IAL_MATHEMATICS + 'wma13-01-rms-20260122.pdf',
    ],
    '2025-06': [
      IAL_MATHEMATICS + 'wma13-01-que-20250530.pdf',
      IAL_MATHEMATICS + 'wma13-01-rms-20250814.pdf',
    ],
    '2025-01': [
      IAL_MATHEMATICS + 'wma13-01-que-20250117.pdf',
      IAL_MATHEMATICS + 'wma13-01-rms-20250306.pdf',
    ],
    '2024-10': [
      IAL_MATHEMATICS + 'wma13-01-que-20241022.pdf',
      IAL_MATHEMATICS + 'wma13-01-rms-20250116.pdf',
    ],
    '2024-06': [
      IAL_MATHEMATICS + 'wma13-01-que-20240531.pdf',
      IAL_MATHEMATICS + 'wma13-01-rms-20240815.pdf',
    ],
    '2024-01': [
      IAL_MATHEMATICS + 'wma13-01-que-20240109.pdf',
      IAL_MATHEMATICS + 'wma13-01-rms-20240307.pdf',
    ],
    '2023-10': [
      IAL_MATHEMATICS + 'wma13-01-que-20231019.pdf',
      IAL_MATHEMATICS + 'wma13-01-rms-20240118.pdf',
    ],
    '2023-06': [
      IAL_MATHEMATICS + 'wma13-01-que-20230601.pdf',
      IAL_MATHEMATICS + 'wma13-01-rms-20230817.pdf',
    ],
    '2023-01': [
      IAL_MATHEMATICS_OLD + 'wma13-01-que-20230113.pdf',
      IAL_MATHEMATICS_OLD + 'wma13-01-rms-20230302.pdf',
    ],
    '2022-10': [
      IAL_MATHEMATICS_OLD + 'wma13-01-que-20221020.pdf',
      IAL_MATHEMATICS_OLD + 'wma13-01-rms-20230112.pdf',
    ],
    '2022-06': [
      IAL_MATHEMATICS_OLD + 'wma13-01-que-20220527.pdf',
      IAL_MATHEMATICS_OLD + 'wma13-01-rms-20220818.pdf',
    ],
    '2022-01': [
      IAL_MATHEMATICS_OLD + 'WMA13_01_que_20220114.pdf',
      IAL_MATHEMATICS_OLD + 'wma13-01-rms-20220303.pdf',
    ],
    '2021-10': [
      IAL_MATHEMATICS_OLD + 'WMA13_01_que_20211022.pdf',
      IAL_MATHEMATICS_OLD + 'wma13-01-rms-20220113.pdf',
    ],
    '2021-06': [
      IAL_MATHEMATICS_OLD + 'wma13-01-que-20210430.pdf',
      IAL_MATHEMATICS_OLD + 'WMA13_01_rms_20210604.pdf',
    ],
    '2021-01': [
      IAL_MATHEMATICS_OLD + 'WMA13_01_que_20210304.pdf',
      IAL_MATHEMATICS_OLD + 'WMA13_01_msc_20210304.pdf',
    ],
    '2020-10': [
      IAL_MATHEMATICS_OLD + 'wma13-01-que-20201009.pdf',
      IAL_MATHEMATICS_OLD + 'wma13-01-msc-20210113.pdf',
    ],
    '2020-01': [
      IAL_MATHEMATICS_OLD + 'Question-paper-Unit-3-WMA13-%20January-2020.pdf',
      IAL_MATHEMATICS_OLD + 'WMA13_01_rms_20200305.pdf',
    ],
  },
  wma14: {
    '2025-10': [
      IAL_MATHEMATICS + 'wma14-01-que-20251029.pdf',
      IAL_MATHEMATICS + 'wma14-01-rms-20260122.pdf',
    ],
    '2025-06': [
      IAL_MATHEMATICS + 'wma14-01-que-20250606.pdf',
      IAL_MATHEMATICS + 'wma14-01-rms-20250814.pdf',
    ],
    '2025-01': [
      IAL_MATHEMATICS + 'wma14-01-que-20250122.pdf',
      IAL_MATHEMATICS + 'wma14-01-rms-20250306.pdf',
    ],
    '2024-10': [
      IAL_MATHEMATICS + 'wma14-01-que-20241029.pdf',
      IAL_MATHEMATICS + 'wma14-01-rms-20250116.pdf',
    ],
    '2024-06': [
      IAL_MATHEMATICS + 'wma14-01-que-20240607.pdf',
      IAL_MATHEMATICS + 'wma14-01-rms-20240815.pdf',
    ],
    '2024-01': [
      IAL_MATHEMATICS + 'wma14-01-que-20240119.pdf',
      IAL_MATHEMATICS + 'wma14-01-rms-20240307.pdf',
    ],
    '2023-10': [
      IAL_MATHEMATICS + 'wma14-01-que-20231024.pdf',
      IAL_MATHEMATICS + 'wma14-01-rms-20240118.pdf',
    ],
    '2023-06': [
      IAL_MATHEMATICS + 'wma14-01-que-20230610.pdf',
      IAL_MATHEMATICS + 'wma14-01-rms-20230817.pdf',
    ],
    '2023-01': [
      IAL_MATHEMATICS_OLD + 'wma14-01-que-20230120.pdf',
      IAL_MATHEMATICS_OLD + 'wma14-01-rms-20230302.pdf',
    ],
    '2022-10': [
      IAL_MATHEMATICS_OLD + 'wma14-01-que-20221025.pdf',
      IAL_MATHEMATICS_OLD + 'wma14-01-rms-20230112.pdf',
    ],
    '2022-06': [
      IAL_MATHEMATICS_OLD + 'wma14-01-que-20220602.pdf',
      IAL_MATHEMATICS_OLD + 'wma14-01-rms-20220818.pdf',
    ],
    '2022-01': [
      IAL_MATHEMATICS_OLD + 'WMA14_01_que_20220121.pdf',
      IAL_MATHEMATICS_OLD + 'WMA14_01_rms_20220303.pdf',
    ],
    '2021-10': [
      IAL_MATHEMATICS_OLD + 'WMA14_01_que_20211029.pdf',
      IAL_MATHEMATICS_OLD + 'WMA14_01_rms_20220113.pdf',
    ],
    '2021-06': [
      IAL_MATHEMATICS_OLD + 'wma14-01-que-20210507.pdf',
      IAL_MATHEMATICS_OLD + 'WMA14_01_rms_20210604.pdf',
    ],
    '2021-01': [
      IAL_MATHEMATICS_OLD + 'WMA14_01_que_20210304.pdf',
      IAL_MATHEMATICS_OLD + 'wma14-01-msc-20210304.pdf',
    ],
    '2020-10': [
      IAL_MATHEMATICS_OLD + 'wma14-01-que-20201014.pdf',
      IAL_MATHEMATICS_OLD + 'WMA14_01_msc_20210113.pdf',
    ],
  },
  wme01: {
    '2025-10': [
      IAL_MATHEMATICS + 'wme01-01-que-20251014.pdf',
      IAL_MATHEMATICS + 'wme01-01-rms-20260122.pdf',
    ],
    '2025-06': [
      IAL_MATHEMATICS + 'wme01-01-que-20250507.pdf',
      IAL_MATHEMATICS + 'wme01-01-rms-20250814.pdf',
    ],
    '2025-01': [
      IAL_MATHEMATICS + 'wme01-01-que-20250111.pdf',
      IAL_MATHEMATICS + 'wme01-01-rms-20250306.pdf',
    ],
    '2024-10': [
      IAL_MATHEMATICS + 'wme01-01-que-20241012.pdf',
      IAL_MATHEMATICS + 'wme01-01-rms-20250116.pdf',
    ],
    '2024-06': [
      IAL_MATHEMATICS + 'wme01-01-que-20240508.pdf',
      IAL_MATHEMATICS + 'wme01-01-rms-20240815.pdf',
    ],
    '2024-01': [
      IAL_MATHEMATICS + 'wme01-01-que-20240118.pdf',
      IAL_MATHEMATICS + 'wme01-01-rms-20240307.pdf',
    ],
    '2023-10': [
      IAL_MATHEMATICS + 'wme01-01-que-20231017.pdf',
      IAL_MATHEMATICS + 'wme01-01-rms-20240118.pdf',
    ],
    '2023-06': [
      IAL_MATHEMATICS + 'wme01-01-que-20230517.pdf',
      IAL_MATHEMATICS + 'wme01-01-rms-20230817.pdf',
    ],
    '2023-01': [
      IAL_MATHEMATICS_OLD + 'wme01-01-que-20230118.pdf',
      IAL_MATHEMATICS_OLD + 'wme01-01-rms-20230302.pdf',
    ],
    '2022-10': [
      IAL_MATHEMATICS_OLD + 'wme01-01-que-20221018.pdf',
      IAL_MATHEMATICS_OLD + 'wme01-01-rms-20230112.pdf',
    ],
    '2022-06': [
      IAL_MATHEMATICS_OLD + 'wme01-01-que-20220511.pdf',
      IAL_MATHEMATICS_OLD + 'wme01-01-rms-20220818.pdf',
    ],
    '2022-01': [
      IAL_MATHEMATICS_OLD + 'WME01_01_que_20220111.pdf',
      IAL_MATHEMATICS_OLD + 'WME01_01_rms_20220303.pdf',
    ],
    '2021-10': [
      IAL_MATHEMATICS_OLD + 'wme01-01-que-20211014.pdf',
      IAL_MATHEMATICS_OLD + 'wme01-01-rms-20220113.pdf',
    ],
    '2021-06': [
      IAL_MATHEMATICS_OLD + 'WME01_01_que_20210430.pdf',
      IAL_MATHEMATICS_OLD + 'WME01_01_rms_20210604.pdf',
    ],
    '2021-01': [
      IAL_MATHEMATICS_OLD + 'WME01_01_que_20210304.pdf',
      IAL_MATHEMATICS_OLD + 'wme01-01-msc-20210304.pdf',
    ],
    '2020-10': [
      IAL_MATHEMATICS_OLD + 'wme01-01-que-20201017.pdf',
      IAL_MATHEMATICS_OLD + 'WME01_01_msc_20210113.pdf',
    ],
    '2020-01': [
      IAL_MATHEMATICS_OLD + 'WME01_01_que_20200305.pdf',
      IAL_MATHEMATICS_OLD + 'wme01-01-rms-20200305.pdf',
    ],
  },
  wme02: {
    '2025-10': [
      IAL_MATHEMATICS + 'wme02-01-que-20251024.pdf',
      IAL_MATHEMATICS + 'wme02-01-rms-20260122.pdf',
    ],
    '2025-06': [
      IAL_MATHEMATICS + 'wme02-01-que-20250603.pdf',
      IAL_MATHEMATICS + 'wme02-01-rms-20250814.pdf',
    ],
    '2025-01': [
      IAL_MATHEMATICS + 'wme02-01-que-20250118.pdf',
      IAL_MATHEMATICS + 'wme02-01-rms-20250306.pdf',
    ],
    '2024-10': [
      IAL_MATHEMATICS + 'wme02-01-que-20241024.pdf',
      IAL_MATHEMATICS + 'wme02-01-rms-20250116.pdf',
    ],
    '2024-06': [
      IAL_MATHEMATICS + 'wme02-01-que-20240601.pdf',
      IAL_MATHEMATICS + 'wme02-01-rms-20240815.pdf',
    ],
    '2024-01': [
      IAL_MATHEMATICS + 'wme02-01-que-20240112.pdf',
      IAL_MATHEMATICS + 'wme02-01-rms-20240307.pdf',
    ],
    '2023-10': [
      IAL_MATHEMATICS + 'wme02-01-que-20231027.pdf',
      IAL_MATHEMATICS + 'wme02-01-rms-20240118.pdf',
    ],
    '2023-06': [
      IAL_MATHEMATICS + 'wme02-01-que-20230526.pdf',
      IAL_MATHEMATICS + 'wme02-01-rms-20230817.pdf',
    ],
    '2023-01': [
      IAL_MATHEMATICS_OLD + 'wme02-01-que-20230120.pdf',
      IAL_MATHEMATICS_OLD + 'wme02-01-rms-20230302.pdf',
    ],
    '2022-10': [
      IAL_MATHEMATICS_OLD + 'wme02-01-que-20221028.pdf',
      IAL_MATHEMATICS_OLD + 'wme02-01-rms-20230112.pdf',
    ],
    '2022-06': [
      IAL_MATHEMATICS_OLD + 'wme02-01-que-20220517.pdf',
      IAL_MATHEMATICS_OLD + 'wme02-01-rms-20220818.pdf',
    ],
    '2022-01': [
      IAL_MATHEMATICS_OLD + 'WME02_01_que_20220122.pdf',
      IAL_MATHEMATICS_OLD + 'WME02_01_rms_20220303.pdf',
    ],
    '2021-10': [
      IAL_MATHEMATICS_OLD + 'WME02_01_que_20211019.pdf',
      IAL_MATHEMATICS_OLD + 'WME02_01_rms_20220113.pdf',
    ],
    '2021-06': [
      IAL_MATHEMATICS_OLD + 'WME02_01_que_20210422.pdf',
      IAL_MATHEMATICS_OLD + 'WME02_01_rms_20210604.pdf',
    ],
    '2021-01': [
      IAL_MATHEMATICS_OLD + 'WME02_01_que_20210304.pdf',
      IAL_MATHEMATICS_OLD + 'WME02_01_msc_20210304.pdf',
    ],
    '2020-10': [
      IAL_MATHEMATICS_OLD + 'WME02_01_que_20201021.pdf',
      IAL_MATHEMATICS_OLD + 'WME02_01_msc_20210113.pdf',
    ],
    '2020-01': [
      IAL_MATHEMATICS_OLD + 'WME02_01_que_20200305.pdf',
      IAL_MATHEMATICS_OLD + 'WME02_01_rms_20200305.pdf',
    ],
  },
  wme03: {
    '2025-06': [
      IAL_MATHEMATICS + 'wme03-01-que-20250613.pdf',
      IAL_MATHEMATICS + 'wme03-01-rms-20250814.pdf',
    ],
    '2025-01': [
      IAL_MATHEMATICS + 'wme03-01-que-20250124.pdf',
      IAL_MATHEMATICS + 'wme03-01-rms-20250306.pdf',
    ],
    '2024-06': [
      IAL_MATHEMATICS + 'wme03-01-que-20240613.pdf',
      IAL_MATHEMATICS + 'wme03-01-rms-20240815.pdf',
    ],
    '2024-01': [
      IAL_MATHEMATICS + 'wme03-01-que-20240120.pdf',
      IAL_MATHEMATICS + 'wme03-01-rms-20240307.pdf',
    ],
    '2023-06': [
      IAL_MATHEMATICS + 'wme03-01-que-20230607.pdf',
      IAL_MATHEMATICS + 'wme03-01-rms-20230817.pdf',
    ],
    '2023-01': [
      IAL_MATHEMATICS_OLD + 'wme03-01-que-20230111.pdf',
      IAL_MATHEMATICS_OLD + 'wme03-01-rms-20230302.pdf',
    ],
    '2022-06': [
      IAL_MATHEMATICS_OLD + 'wme03-01-que-20220531.pdf',
      IAL_MATHEMATICS_OLD + 'wme03-01-rms-20220818.pdf',
    ],
    '2022-01': [
      IAL_MATHEMATICS_OLD + 'wme03-01-que-20220120.pdf',
      IAL_MATHEMATICS_OLD + 'WME03_01_rms_20220303.pdf',
    ],
    '2021-10': [
      IAL_MATHEMATICS_OLD + 'WME03_01_que_20211026.pdf',
      IAL_MATHEMATICS_OLD + 'WME03_01_rms_20220113.pdf',
    ],
    '2021-06': [
      IAL_MATHEMATICS_OLD + 'WME03_01_que_20210430.pdf',
      IAL_MATHEMATICS_OLD + 'WME03_01_rms_20210604.pdf',
    ],
    '2021-01': [
      IAL_MATHEMATICS_OLD + 'WME03_01_que_20210304.pdf',
      IAL_MATHEMATICS_OLD + 'WME03_01_msc_20210304.pdf',
    ],
    '2020-10': [
      IAL_MATHEMATICS_OLD + 'WME03_01_que_20201014.pdf',
      IAL_MATHEMATICS_OLD + 'wme03-01-msc-20210113.pdf',
    ],
    '2020-01': [
      IAL_MATHEMATICS_OLD + 'WME03_01_que_20200110.pdf',
      IAL_MATHEMATICS_OLD + 'WME03_01_rms_20200305.pdf',
    ],
  },
  wph11: {
    '2025-10': [
      IAL_PHYSICS + 'wph11-01-que-20251009.pdf',
      IAL_PHYSICS + 'wph11-01-rms-20260122.pdf',
    ],
    '2025-06': [
      IAL_PHYSICS + 'wph11-01-que-20250510.pdf',
      IAL_PHYSICS + 'wph11-01-rms-20250814.pdf',
    ],
    '2025-01': [
      IAL_PHYSICS + 'wph11-01-que-20250109.pdf',
      IAL_PHYSICS + 'wph11-01-rms-20250306.pdf',
    ],
    '2024-10': [
      IAL_PHYSICS + 'wph11-01-que-20241011.pdf',
      IAL_PHYSICS + 'wph11-01-rms-20250116.pdf',
    ],
    '2024-06': [
      IAL_PHYSICS + 'wph11-01-que-20240511.pdf',
      IAL_PHYSICS + 'wph11-01-rms-20240815.pdf',
    ],
    '2024-01': [
      IAL_PHYSICS + 'wph11-01-que-20240112.pdf',
      IAL_PHYSICS + 'wph11-01-rms-20240307.pdf',
    ],
    '2023-10': [
      IAL_PHYSICS + 'wph11-01-que-20231012.pdf',
      IAL_PHYSICS + 'wph11-01-rms-20240118.pdf',
    ],
    '2023-06': [
      IAL_PHYSICS + 'wph11-01-que-20230513.pdf',
      IAL_PHYSICS + 'wph11-01-rms-20230817.pdf',
    ],
    '2023-01': [
      IAL_PHYSICS_OLD + 'wph11-01-que-20230111.pdf',
      IAL_PHYSICS_OLD + 'wph11-01-rms-20230302.pdf',
    ],
    '2022-10': [
      IAL_PHYSICS_OLD + 'wph11-01-que-20221013.pdf',
      IAL_PHYSICS_OLD + 'wph11-01-rms-20230112.pdf',
    ],
    '2022-06': [
      IAL_PHYSICS_OLD + 'wph11-01-que-20220512.pdf',
      IAL_PHYSICS_OLD + 'wph11-01-rms-20220818.pdf',
    ],
    '2022-01': [
      IAL_PHYSICS_OLD + 'WPH11_01_que_20220111.pdf',
      IAL_PHYSICS_OLD + 'WPH11_01_rms_20220303.pdf',
    ],
    '2021-10': [
      IAL_PHYSICS_OLD + 'WPH11_01_que_20211007.pdf',
      IAL_PHYSICS_OLD + 'WPH11_01_rms_20220113.pdf',
    ],
    '2021-06': [
      IAL_PHYSICS_OLD + 'WPH11_01_que_20210429.pdf',
      IAL_PHYSICS_OLD + 'WPH11_01_rms_20210604.pdf',
    ],
    '2021-01': [
      IAL_PHYSICS_OLD + 'WPH11_01_que_20210304.pdf',
      IAL_PHYSICS_OLD + 'WPH11_01_msc_20210304.pdf',
    ],
    '2020-10': [
      IAL_PHYSICS_OLD + 'WPH11_01_que_20201008.pdf',
      IAL_PHYSICS_OLD + 'WPH11_01_msc_20210113.pdf',
    ],
    '2020-01': [
      IAL_PHYSICS_OLD + 'WPH11_01_que_20200305.pdf',
      IAL_PHYSICS_OLD + 'WPH11_01_rms_20200305.pdf',
    ],
  },
  wph12: {
    '2025-10': [
      IAL_PHYSICS + 'wph12-01-que-20251016.pdf',
      IAL_PHYSICS + 'wph12-01-rms-20260122.pdf',
    ],
    '2025-06': [
      IAL_PHYSICS + 'wph12-01-que-20250515.pdf',
      IAL_PHYSICS + 'wph12-01-rms-20250814.pdf',
    ],
    '2025-01': [
      IAL_PHYSICS + 'wph12-01-que-20250118.pdf',
      IAL_PHYSICS + 'wph12-01-rms-20250306.pdf',
    ],
    '2024-10': [
      IAL_PHYSICS + 'wph12-01-que-20241016.pdf',
      IAL_PHYSICS + 'wph12-01-rms-20250116.pdf',
    ],
    '2024-06': [
      IAL_PHYSICS + 'wph12-01-que-20240516.pdf',
      IAL_PHYSICS + 'wph12-01-rms-20240815.pdf',
    ],
    '2024-01': [
      IAL_PHYSICS + 'wph12-01-que-20240119.pdf',
      IAL_PHYSICS + 'wph12-01-rms-20240307.pdf',
    ],
    '2023-10': [
      IAL_PHYSICS + 'wph12-01-que-20231017.pdf',
      IAL_PHYSICS + 'wph12-01-rms-20240118.pdf',
    ],
    '2023-06': [
      IAL_PHYSICS + 'wph12-01-que-20230518.pdf',
      IAL_PHYSICS + 'wph12-01-rms-20230817.pdf',
    ],
    '2023-01': [
      IAL_PHYSICS_OLD + 'wph12-01-que-20230114.pdf',
      IAL_PHYSICS_OLD + 'wph12-01-rms-20230302.pdf',
    ],
    '2022-10': [
      IAL_PHYSICS_OLD + 'wph12-01-que-20221018.pdf',
      IAL_PHYSICS_OLD + 'wph12-01-rms-20230112.pdf',
    ],
    '2022-06': [
      IAL_PHYSICS_OLD + 'wph12-01-que-20220517.pdf',
      IAL_PHYSICS_OLD + 'wph12-01-rms-20220818.pdf',
    ],
    '2022-01': [
      IAL_PHYSICS_OLD + 'WPH12_01_que_20220115.pdf',
      IAL_PHYSICS_OLD + 'WPH12_01_rms_20220303.pdf',
    ],
    '2021-10': [
      IAL_PHYSICS_OLD + 'WPH12_01_que_20211012.pdf',
      IAL_PHYSICS_OLD + 'WPH12_01_rms_20220113.pdf',
    ],
    '2021-06': [
      IAL_PHYSICS_OLD + 'WPH12_01_que_20210429.pdf',
      IAL_PHYSICS_OLD + 'WPH12_01_rms_20210604.pdf',
    ],
    '2021-01': [
      IAL_PHYSICS_OLD + 'WPH12_01_que_20210304.pdf',
      IAL_PHYSICS_OLD + 'WPH12_01_msc_20210304.pdf',
    ],
    '2020-10': [
      IAL_PHYSICS_OLD + 'WPH12_01_que_20201013.pdf',
      IAL_PHYSICS_OLD + 'WPH12_01_msc_20210113.pdf',
    ],
    '2020-01': [
      IAL_PHYSICS_OLD + 'WPH12_01_que_20200305.pdf',
      IAL_PHYSICS_OLD + 'WPH12_01_rms_20200305.pdf',
    ],
  },
  wph13: {
    '2025-10': [
      IAL_PHYSICS + 'wph13-01-que-20251018.pdf',
      IAL_PHYSICS + 'wph13-01-rms-20260122.pdf',
    ],
    '2025-06': [
      IAL_PHYSICS + 'wph13-01-que-20250520.pdf',
      IAL_PHYSICS + 'wph13-01-rms-20250814.pdf',
    ],
    '2025-01': [
      IAL_PHYSICS + 'wph13-01-que-20250123.pdf',
      IAL_PHYSICS + 'wph13-01-rms-20250306.pdf',
    ],
    '2024-10': [
      IAL_PHYSICS + 'wph13-01-que-20241019.pdf',
      IAL_PHYSICS + 'wph13-01-rms-20250116.pdf',
    ],
    '2024-06': [
      IAL_PHYSICS + 'wph13-01-que-20240521.pdf',
      IAL_PHYSICS + 'wph13-01-rms-20240815.pdf',
    ],
    '2024-01': [
      IAL_PHYSICS + 'wph13-01-que-20240124.pdf',
      IAL_PHYSICS + 'wph13-01-rms-20240307.pdf',
    ],
    '2023-10': [
      IAL_PHYSICS + 'wph13-01-que-20231019.pdf',
      IAL_PHYSICS + 'wph13-01-rms-20240118.pdf',
    ],
    '2023-06': [
      IAL_PHYSICS + 'wph13-01-que-20230523.pdf',
      IAL_PHYSICS + 'wph13-01-rms-20230817.pdf',
    ],
    '2023-01': [
      IAL_PHYSICS_OLD + 'wph13-01-que-20230119.pdf',
      IAL_PHYSICS_OLD + 'wph13-01-rms-20230302.pdf',
    ],
    '2022-10': [
      IAL_PHYSICS_OLD + 'wph13-01-que-20221020.pdf',
      IAL_PHYSICS_OLD + 'wph13-01-rms-20230112.pdf',
    ],
    '2022-06': [
      IAL_PHYSICS_OLD + 'wph13-01-que-20220525.pdf',
      IAL_PHYSICS_OLD + 'wph13-01-rms-20220818.pdf',
    ],
    '2021-10': [
      IAL_PHYSICS_OLD + 'WPH13_01_que_20211015.pdf',
      IAL_PHYSICS_OLD + 'WPH13_01_rms_20220113.pdf',
    ],
    '2021-06': [
      IAL_PHYSICS_OLD + 'WPH13_01_que_20210511.pdf',
      IAL_PHYSICS_OLD + 'WPH13_01_rms_20210604.pdf',
    ],
    '2021-01': [
      IAL_PHYSICS_OLD + 'WPH13_01_que_20210304.pdf',
      IAL_PHYSICS_OLD + 'WPH13_01_msc_20210304.pdf',
    ],
    '2020-10': [
      IAL_PHYSICS_OLD + 'WPH13_01_que_20201016.pdf',
      IAL_PHYSICS_OLD + 'WPH13_01__msc_20210113.pdf',
    ],
    '2020-01': [
      IAL_PHYSICS_OLD + 'WPH13_01_que_20200305.pdf',
      IAL_PHYSICS_OLD + 'WPH13_01_rms_20200305.pdf',
    ],
  },
  wph14: {
    '2025-10': [
      IAL_PHYSICS + 'wph14-01-que-20251022.pdf',
      IAL_PHYSICS + 'wph14-01-rms-20260122.pdf',
    ],
    '2025-06': [
      IAL_PHYSICS + 'wph14-01-que-20250530.pdf',
      IAL_PHYSICS + 'wph14-01-rms-20250814.pdf',
    ],
    '2025-01': [
      IAL_PHYSICS + 'wph14-01-que-20250111.pdf',
      IAL_PHYSICS + 'wph14-01-rms-20250306.pdf',
    ],
    '2024-10': [
      IAL_PHYSICS + 'wph14-01-que-20241024.pdf',
      IAL_PHYSICS + 'wph14-01-rms-20250116.pdf',
    ],
    '2024-06': [
      IAL_PHYSICS + 'wph14-01-que-20240601.pdf',
      IAL_PHYSICS + 'wph14-01-rms-20240815.pdf',
    ],
    '2024-01': [
      IAL_PHYSICS + 'wph14-01-que-20240110.pdf',
      IAL_PHYSICS + 'wph14-01-rms-20240307.pdf',
    ],
    '2023-10': [
      IAL_PHYSICS + 'wph14-01-que-20231021.pdf',
      IAL_PHYSICS + 'wph14-01-rms-20240118.pdf',
    ],
    '2023-06': [
      IAL_PHYSICS + 'wph14-01-que-20230531.pdf',
      IAL_PHYSICS + 'wph14-01-rms-20230817.pdf',
    ],
    '2023-01': [
      IAL_PHYSICS_OLD + 'wph14-01-que-20230112.pdf',
      IAL_PHYSICS_OLD + 'wph14-01-rms_20230302.pdf',
    ],
    '2022-10': [
      IAL_PHYSICS_OLD + 'wph14-01-que-20221022.pdf',
      IAL_PHYSICS_OLD + 'wph14-01-rms-20230112.pdf',
    ],
    '2022-06': [
      IAL_PHYSICS_OLD + 'wph14-01-que-20220601.pdf',
      IAL_PHYSICS_OLD + 'wph14-01-rms-20220818.pdf',
    ],
    '2022-01': [
      IAL_PHYSICS_OLD + 'WPH14_01_que_20220113.pdf',
      IAL_PHYSICS_OLD + 'WPH14_01_rms_20220303.pdf',
    ],
    '2021-10': [
      IAL_PHYSICS_OLD + 'WPH14_01_que_20211020.pdf',
      IAL_PHYSICS_OLD + 'WPH14_01_rms_20220113.pdf',
    ],
    '2021-06': [
      IAL_PHYSICS_OLD + 'WPH14_01_que_20210428.pdf',
      IAL_PHYSICS_OLD + 'WPH14_01_rms_20210604.pdf',
    ],
    '2021-01': [
      IAL_PHYSICS_OLD + 'wph14-01-que-20210304.pdf',
      IAL_PHYSICS_OLD + 'wph14-01-msc-20210304.pdf',
    ],
    '2020-10': [
      IAL_PHYSICS_OLD + 'WPH14_01_que_20201021.pdf',
      IAL_PHYSICS_OLD + 'WPH14_01_msc_20210113.pdf',
    ],
    '2020-01': [
      IAL_PHYSICS_OLD + 'WPH14_01_que_20200305.pdf',
      IAL_PHYSICS_OLD + 'WPH14_01_rms_20200305.pdf',
    ],
  },
  wph15: {
    '2025-10': [
      IAL_PHYSICS + 'wph15-01-que-20251029.pdf',
      IAL_PHYSICS + 'wph15-01-rms-20260122.pdf',
    ],
    '2025-06': [
      IAL_PHYSICS + 'wph15-01-que-20250605.pdf',
      IAL_PHYSICS + 'wph15-01-rms-20250814.pdf',
    ],
    '2025-01': [
      IAL_PHYSICS + 'wph15-01-que-20250116.pdf',
      IAL_PHYSICS + 'wph15-01-rms-20250306.pdf',
    ],
    '2024-10': [
      IAL_PHYSICS + 'wph15-01-que-20241029.pdf',
      IAL_PHYSICS + 'wph15-01-rms-20250116.pdf',
    ],
    '2024-06': [
      IAL_PHYSICS + 'wph15-01-que-20240606.pdf',
      IAL_PHYSICS + 'wph15-01-rms-20240815.pdf',
    ],
    '2024-01': [
      IAL_PHYSICS + 'wph15-01-que-20240116.pdf',
      IAL_PHYSICS + 'wph15-01-rms-20240307.pdf',
    ],
    '2023-10': [
      IAL_PHYSICS + 'wph15-01-que-20231025.pdf',
      IAL_PHYSICS + 'wph15-01-rms-20240118.pdf',
    ],
    '2023-06': [
      IAL_PHYSICS + 'wph15-01-que-20230610.pdf',
      IAL_PHYSICS + 'wph15-01-rms-20230817.pdf',
    ],
    '2023-01': [
      IAL_PHYSICS_OLD + 'wph15-01-que-20230118.pdf',
      IAL_PHYSICS_OLD + 'wph15-01-rms-20230302.pdf',
    ],
    '2022-10': [
      IAL_PHYSICS_OLD + 'wph15-01-que-20221026.pdf',
      IAL_PHYSICS_OLD + 'wph15-01-rms-20230112.pdf',
    ],
    '2022-06': [
      IAL_PHYSICS_OLD + 'wph15-01-que-20220608.pdf',
      IAL_PHYSICS_OLD + 'wph15-01-rms-20220818.pdf',
    ],
    '2021-10': [
      IAL_PHYSICS_OLD + 'WPH15_01_que_20211023.pdf',
      IAL_PHYSICS_OLD + 'WPH15_01_rms_20220113.pdf',
    ],
    '2021-06': [
      IAL_PHYSICS_OLD + 'WPH15_01_que_20210429.pdf',
      IAL_PHYSICS_OLD + 'WPH15_01_rms_20210604.pdf',
    ],
    '2021-01': [
      IAL_PHYSICS_OLD + 'WPH15_01_que_20210304.pdf',
      IAL_PHYSICS_OLD + 'WPH15_01_msc_20210304.pdf',
    ],
    '2020-10': [
      IAL_PHYSICS_OLD + 'WPH15_01_que_20201024.pdf',
      IAL_PHYSICS_OLD + 'WPH15_01_msc_20210113.pdf',
    ],
  },
  wph16: {
    '2025-10': [
      IAL_PHYSICS + 'wph16-01-que-20251031.pdf',
      IAL_PHYSICS + 'wph16-01-rms-20260122.pdf',
    ],
    '2025-06': [
      IAL_PHYSICS + 'wph16-01-que-20250610.pdf',
      IAL_PHYSICS + 'wph16-01-rms-20250814.pdf',
    ],
    '2025-01': [
      IAL_PHYSICS + 'wph16-01-que-20250121.pdf',
      IAL_PHYSICS + 'wph16-01-rms-20250306.pdf',
    ],
    '2024-10': [
      IAL_PHYSICS + 'wph16-01-que-20241101.pdf',
      IAL_PHYSICS + 'wph16-01-rms-20250116.pdf',
    ],
    '2024-06': [
      IAL_PHYSICS + 'wph16-01-que-20240611.pdf',
      IAL_PHYSICS + 'wph16-01-rms-20240815.pdf',
    ],
    '2024-01': [
      IAL_PHYSICS + 'wph16-01-que-20240123.pdf',
      IAL_PHYSICS + 'wph16-01-rms-20240307.pdf',
    ],
    '2023-10': [
      IAL_PHYSICS + 'wph16-01-que-20231028.pdf',
      IAL_PHYSICS + 'wph16-01-rms-20240118.pdf',
    ],
    '2023-06': [
      IAL_PHYSICS + 'wph16-01-que-20230615.pdf',
      IAL_PHYSICS + 'wph16-01-rms-20230817.pdf',
    ],
    '2023-01': [
      IAL_PHYSICS_OLD + 'wph16-01-que-20230120.pdf',
      IAL_PHYSICS_OLD + 'wph16-01-rms-20230302.pdf',
    ],
    '2022-10': [
      IAL_PHYSICS_OLD + 'wph16-01-que-20221029.pdf',
      IAL_PHYSICS_OLD + 'wph16-01-rms-20230112.pdf',
    ],
    '2022-06': [
      IAL_PHYSICS_OLD + 'wph16-01-que-20220616.pdf',
      IAL_PHYSICS_OLD + 'wph16-01-rms-20220818.pdf',
    ],
    '2021-10': [
      IAL_PHYSICS_OLD + 'WPH16_01_que_20211028.pdf',
      IAL_PHYSICS_OLD + 'WPH16_01_rms_20220113.pdf',
    ],
    '2021-06': [
      IAL_PHYSICS_OLD + 'WPH16_01_que_20210511.pdf',
      IAL_PHYSICS_OLD + 'WPH16_01_rms_20210604.pdf',
    ],
    '2021-01': [
      IAL_PHYSICS_OLD + 'WPH16_01_que_20210304.pdf',
      IAL_PHYSICS_OLD + 'wph16-01-msc-20210304.pdf',
    ],
    '2020-10': [
      IAL_PHYSICS_OLD + 'WPH16_01_que_20201029.pdf',
      IAL_PHYSICS_OLD + 'WPH16_01_msc_20210113.pdf',
    ],
  },
  wps01: {
    '2025-06': [
      IAL_PSYCHOLOGY + 'wps01-01-que-20250507.pdf',
      IAL_PSYCHOLOGY + 'wps01-01-rms-20250814.pdf',
    ],
    '2025-01': [
      IAL_PSYCHOLOGY + 'wps01-01-que-20250109.pdf',
      IAL_PSYCHOLOGY + 'wps01-01-rms-20250306.pdf',
    ],
    '2024-06': [
      IAL_PSYCHOLOGY + 'wps01-01-que-20240508.pdf',
      IAL_PSYCHOLOGY + 'wps01-01-rms-20240815.pdf',
    ],
    '2024-01': [
      IAL_PSYCHOLOGY + 'wps01-01-que-20240118.pdf',
      IAL_PSYCHOLOGY + 'wps01-01-rms-20240307.pdf',
    ],
    '2023-06': [
      IAL_PSYCHOLOGY + 'wps01-01-que-20230512.pdf',
      IAL_PSYCHOLOGY + 'wps01-01-rms-20230817.pdf',
    ],
    '2023-01': [
      IAL_PSYCHOLOGY_OLD + 'wps01-01-que-20230110.pdf',
      IAL_PSYCHOLOGY_OLD + 'wps01-01-rms-20230302.pdf',
    ],
    '2022-06': [
      IAL_PSYCHOLOGY_OLD + 'wps01-01-que-20220514.pdf',
      IAL_PSYCHOLOGY_OLD + 'wps01-01-rms-20220818.pdf',
    ],
    '2022-01': [
      IAL_PSYCHOLOGY_OLD + 'WPS01_01_que_20220112.pdf',
      IAL_PSYCHOLOGY_OLD + 'WPS01_01_rms_20220303.pdf',
    ],
    '2021-06': [
      IAL_PSYCHOLOGY_OLD + 'WPS01_01_que_20210421.pdf',
      IAL_PSYCHOLOGY_OLD + 'WPS01_01_rms_20210604.pdf',
    ],
    '2021-01': [
      IAL_PSYCHOLOGY_OLD + 'WPS01_01_que_20210304.pdf',
      IAL_PSYCHOLOGY_OLD + 'WPS01_01_msc_20210304.pdf',
    ],
    '2020-10': [
      IAL_PSYCHOLOGY_OLD + 'WPS01_01_que_20201007.pdf',
      IAL_PSYCHOLOGY_OLD + 'WPS01_01_msc_20210113.pdf',
    ],
    '2020-01': [
      IAL_PSYCHOLOGY_OLD + 'WPS01_01_que_20200305.pdf',
      IAL_PSYCHOLOGY_OLD + 'WPS01_01_rms_20200305.pdf',
    ],
  },
  wps02: {
    '2025-06': [
      IAL_PSYCHOLOGY + 'wps02-01-que-20250521.pdf',
      IAL_PSYCHOLOGY + 'wps02-01-rms-20250814.pdf',
    ],
    '2025-01': [
      IAL_PSYCHOLOGY + 'wps02-01-que-20250114.pdf',
      IAL_PSYCHOLOGY + 'wps02-01-rms-20250306.pdf',
    ],
    '2024-06': [
      IAL_PSYCHOLOGY + 'wps02-01-que-20240522.pdf',
      IAL_PSYCHOLOGY + 'wps02-01-rms-20240815.pdf',
    ],
    '2024-01': [
      IAL_PSYCHOLOGY + 'wps02-01-que-20240113.pdf',
      IAL_PSYCHOLOGY + 'wps02-01-rms-20240307.pdf',
    ],
    '2023-06': [
      IAL_PSYCHOLOGY + 'wps02-01-que-20230525.pdf',
      IAL_PSYCHOLOGY + 'wps02-01-rms-20230817.pdf',
    ],
    '2023-01': [
      IAL_PSYCHOLOGY_OLD + 'wps02-01-que-20230118.pdf',
      IAL_PSYCHOLOGY_OLD + 'wps02-01-rms-20230302.pdf',
    ],
    '2022-06': [
      IAL_PSYCHOLOGY_OLD + 'wps02-01-que-20220521.pdf',
      IAL_PSYCHOLOGY_OLD + 'wps02-01-rms-20220818.pdf',
    ],
    '2022-01': [
      IAL_PSYCHOLOGY_OLD + 'WPS02_01_que_20220121.pdf',
      IAL_PSYCHOLOGY_OLD + 'WPS02_01_rms_20220303.pdf',
    ],
    '2021-06': [
      IAL_PSYCHOLOGY_OLD + 'WPS02_01_que_20210430.pdf',
      IAL_PSYCHOLOGY_OLD + 'WPS02_01_rms_20210604.pdf',
    ],
    '2021-01': [
      IAL_PSYCHOLOGY_OLD + 'WPS02_01_que_20210304.pdf',
      IAL_PSYCHOLOGY_OLD + 'WPS02_01_msc_20210304.pdf',
    ],
    '2020-10': [
      IAL_PSYCHOLOGY_OLD + 'WPS02_01_que_20201013.pdf',
      IAL_PSYCHOLOGY_OLD + 'WPS02_01_msc_20210113.pdf',
    ],
    '2020-01': [
      IAL_PSYCHOLOGY_OLD + 'WPS02_01_que_20200305.pdf',
      IAL_PSYCHOLOGY_OLD + 'WPS02_01_rms_20200305.pdf',
    ],
  },
  wps03: {
    '2025-06': [
      IAL_PSYCHOLOGY + 'wps03-01-que-20250528.pdf',
      IAL_PSYCHOLOGY + 'wps03-01-rms-20250814.pdf',
    ],
    '2025-01': [
      IAL_PSYCHOLOGY + 'wps03-01-que-20250118.pdf',
      IAL_PSYCHOLOGY + 'wps03-01-rms-20250306.pdf',
    ],
    '2024-06': [
      IAL_PSYCHOLOGY + 'wps03-01-que-20240702.pdf',
      IAL_PSYCHOLOGY + 'wps03-01-rms-20240815.pdf',
    ],
    '2024-01': [
      IAL_PSYCHOLOGY + 'wps03-01-que-20240110.pdf',
      IAL_PSYCHOLOGY + 'wps03-01-rms-20240307.pdf',
    ],
    '2023-06': [
      IAL_PSYCHOLOGY + 'wps03-01-que-20230603.pdf',
      IAL_PSYCHOLOGY + 'wps03-01-rms-20230817.pdf',
    ],
    '2023-01': [
      IAL_PSYCHOLOGY_OLD + 'wps03-01-que-20230114.pdf',
      IAL_PSYCHOLOGY_OLD + 'wps03-01-rms-20230302.pdf',
    ],
    '2022-06': [
      IAL_PSYCHOLOGY_OLD + 'wps03-01-que-20220607.pdf',
      IAL_PSYCHOLOGY_OLD + 'wps03-01-rms-20220818.pdf',
    ],
    '2022-01': [
      IAL_PSYCHOLOGY_OLD + 'WPS03_01_que_20220111.pdf',
      IAL_PSYCHOLOGY_OLD + 'WPS03_01_rms_20220303.pdf',
    ],
    '2021-06': [
      IAL_PSYCHOLOGY_OLD + 'WPS03_01_que_20210430.pdf',
      IAL_PSYCHOLOGY_OLD + 'WPS03_01_rms_20210604.pdf',
    ],
    '2021-01': [
      IAL_PSYCHOLOGY_OLD + 'WPS03_01_que_20210304.pdf',
      IAL_PSYCHOLOGY_OLD + 'WPS03_01_msc_20210304.pdf',
    ],
    '2020-10': [
      IAL_PSYCHOLOGY_OLD + 'WPS03_01_que_20201016.pdf',
      IAL_PSYCHOLOGY_OLD + 'WPS03_01_msc_20210113.pdf',
    ],
    '2020-01': [
      IAL_PSYCHOLOGY_OLD + 'WPS03_01_que_20200305.pdf',
      IAL_PSYCHOLOGY_OLD + 'WPS03_01_rms_20200305.pdf',
    ],
  },
  wps04: {
    '2025-06': [
      IAL_PSYCHOLOGY + 'wps04-01-que-20250611.pdf',
      IAL_PSYCHOLOGY + 'wps04-01-rms-20250814.pdf',
    ],
    '2025-01': [
      IAL_PSYCHOLOGY + 'wps04-01-que-20250122.pdf',
      IAL_PSYCHOLOGY + 'wps04-01-rms-20250306.pdf',
    ],
    '2024-06': [
      IAL_PSYCHOLOGY + 'wps04-01-que-20240612.pdf',
      IAL_PSYCHOLOGY + 'wps04-01-rms-20240815.pdf',
    ],
    '2024-01': [
      IAL_PSYCHOLOGY + 'wps04-01-que-20240120.pdf',
      IAL_PSYCHOLOGY + 'wps04-01-rms-20240307.pdf',
    ],
    '2023-06': [
      IAL_PSYCHOLOGY + 'wps04-01-que-20230609.pdf',
      IAL_PSYCHOLOGY + 'wps04-01-rms-20230817.pdf',
    ],
    '2023-01': [
      IAL_PSYCHOLOGY_OLD + 'wps04-01-que-20230121.pdf',
      IAL_PSYCHOLOGY_OLD + 'wps04-01-rms-20230302.pdf',
    ],
    '2022-06': [
      IAL_PSYCHOLOGY_OLD + 'wps04-01-que-20220614.pdf',
      IAL_PSYCHOLOGY_OLD + 'wps04-01-rms-20220818.pdf',
    ],
    '2022-01': [
      IAL_PSYCHOLOGY_OLD + 'WPS04_01_que_20220118.pdf',
      IAL_PSYCHOLOGY_OLD + 'WPS04_01_rms_20220303.pdf',
    ],
    '2021-06': [
      IAL_PSYCHOLOGY_OLD + 'WPS04_01_que_20210512.pdf',
      IAL_PSYCHOLOGY_OLD + 'WPS04_01_rms_20210604.pdf',
    ],
    '2021-01': [
      IAL_PSYCHOLOGY_OLD + 'WPS04_01_que_20210304.pdf',
      IAL_PSYCHOLOGY_OLD + 'WPS04_01_msc_20210304.pdf',
    ],
    '2020-10': [
      IAL_PSYCHOLOGY_OLD + 'WPS04_01_que_20201020.pdf',
      IAL_PSYCHOLOGY_OLD + 'WPS04_01_msc_20210113.pdf',
    ],
    '2020-01': [
      IAL_PSYCHOLOGY_OLD + 'WPS04_01_que_20200305.pdf',
      IAL_PSYCHOLOGY_OLD + 'WPS04_01_rms_20200305.pdf',
    ],
  },
  wst01: {
    '2025-10': [
      IAL_MATHEMATICS + 'wst01-01-que-20251018.pdf',
      IAL_MATHEMATICS + 'wst01-01-rms-20260122.pdf',
    ],
    '2025-06': [
      IAL_MATHEMATICS + 'wst01-01-que-20250521.pdf',
      IAL_MATHEMATICS + 'wst01-01-rms-20250814.pdf',
    ],
    '2025-01': [
      IAL_MATHEMATICS + 'wst01-01-que-20250109.pdf',
      IAL_MATHEMATICS + 'wst01-01-rms-20250306.pdf',
    ],
    '2024-10': [
      IAL_MATHEMATICS + 'wst01-01-que-20241018.pdf',
      IAL_MATHEMATICS + 'wst01-01-rms-20250116.pdf',
    ],
    '2024-06': [
      IAL_MATHEMATICS + 'wst01-01-que-20240522.pdf',
      IAL_MATHEMATICS + 'wst01-01-rms-20240815.pdf',
    ],
    '2024-01': [
      IAL_MATHEMATICS + 'wst01-01-que-20240111.pdf',
      IAL_MATHEMATICS + 'wst01-01-rms-20240307.pdf',
    ],
    '2023-10': [
      IAL_MATHEMATICS + 'wst01-01-que-20231013.pdf',
      IAL_MATHEMATICS + 'wst01-01-rms-20240118.pdf',
    ],
    '2023-06': [
      IAL_MATHEMATICS + 'wst01-01-que-20230512.pdf',
      IAL_MATHEMATICS + 'wst01-01-rms-20230817.pdf',
    ],
    '2023-01': [
      IAL_MATHEMATICS_OLD + 'wst01-01-que-20230119.pdf',
      IAL_MATHEMATICS_OLD + 'wst01-01-rms-20230302.pdf',
    ],
    '2022-10': [
      IAL_MATHEMATICS_OLD + 'wst01-01-que-20221014.pdf',
      IAL_MATHEMATICS_OLD + 'wst01-01-rms-20230112.pdf',
    ],
    '2022-06': [
      IAL_MATHEMATICS_OLD + 'wst01-01-que-20220526.pdf',
      IAL_MATHEMATICS_OLD + 'wst01-01-rms-20220818.pdf',
    ],
    '2022-01': [
      IAL_MATHEMATICS_OLD + 'WST01_01_que_20220113.pdf',
      IAL_MATHEMATICS_OLD + 'WST01_01_rms_20220303.pdf',
    ],
    '2021-10': [
      IAL_MATHEMATICS_OLD + 'WST01_01_que_20211012.pdf',
      IAL_MATHEMATICS_OLD + 'wst01-01-rms-20220113.pdf',
    ],
    '2021-06': [
      IAL_MATHEMATICS_OLD + 'WST01_01_que_20210427.pdf',
      IAL_MATHEMATICS_OLD + 'WST01_01_rms_20210604.pdf',
    ],
    '2021-01': [
      IAL_MATHEMATICS_OLD + 'WST01_01_que_20210304.pdf',
      IAL_MATHEMATICS_OLD + 'WST01_01_msc_20210304.pdf',
    ],
    '2020-10': [
      IAL_MATHEMATICS_OLD + 'wst01-01-que-20201023.pdf',
      IAL_MATHEMATICS_OLD + 'wst01-01-msc-20210113.pdf',
    ],
  },
  wst02: {
    '2025-10': [
      IAL_MATHEMATICS + 'wst02-01-que-20251101.pdf',
      IAL_MATHEMATICS + 'wst02-01-rms-20260122.pdf',
    ],
    '2025-06': [
      IAL_MATHEMATICS + 'wst02-01-que-20250607.pdf',
      IAL_MATHEMATICS + 'wst02-01-rms-20250814.pdf',
    ],
    '2025-01': [
      IAL_MATHEMATICS + 'wst02-01-que-20250117.pdf',
      IAL_MATHEMATICS + 'wst02-01-rms-20250306.pdf',
    ],
    '2024-10': [
      IAL_MATHEMATICS + 'wst02-01-que-20241101.pdf',
      IAL_MATHEMATICS + 'wst02-01-rms-20250116.pdf',
    ],
    '2024-06': [
      IAL_MATHEMATICS + 'wst02-01-que-20240608.pdf',
      IAL_MATHEMATICS + 'wst02-01-rms-20240815.pdf',
    ],
    '2024-01': [
      IAL_MATHEMATICS + 'wst02-01-que-20240113.pdf',
      IAL_MATHEMATICS + 'wst02-01-rms-20240307.pdf',
    ],
    '2023-10': [
      IAL_MATHEMATICS + 'wst02-01-que-20231020.pdf',
      IAL_MATHEMATICS + 'wst02-01-rms-20240118.pdf',
    ],
    '2023-06': [
      IAL_MATHEMATICS + 'wst02-01-que-20230524.pdf',
      IAL_MATHEMATICS + 'wst02-01-rms-20230817.pdf',
    ],
    '2023-01': [
      IAL_MATHEMATICS_OLD + 'wst02-01-que-20230121.pdf',
      IAL_MATHEMATICS_OLD + 'wst02-01-rms-20230302.pdf',
    ],
    '2022-10': [
      IAL_MATHEMATICS_OLD + 'wst02-01-que-20221021.pdf',
      IAL_MATHEMATICS_OLD + 'wst02-01-rms-20230112.pdf',
    ],
    '2022-06': [
      IAL_MATHEMATICS_OLD + 'wst02-01-que-20220601.pdf',
      IAL_MATHEMATICS_OLD + 'wst02-01-rms-20220818.pdf',
    ],
    '2022-01': [
      IAL_MATHEMATICS_OLD + 'WST02_01_que_20220118.pdf',
      IAL_MATHEMATICS_OLD + 'wst02-01-rms-20220303.pdf',
    ],
    '2021-10': [
      IAL_MATHEMATICS_OLD + 'wst02-01-que-20211016.pdf',
      IAL_MATHEMATICS_OLD + 'wst02-01-rms-20220113.pdf',
    ],
    '2021-06': [
      IAL_MATHEMATICS_OLD + 'WST02_01_que_20210430.pdf',
      IAL_MATHEMATICS_OLD + 'wst02-01-rms-20210604.pdf',
    ],
    '2021-01': [
      IAL_MATHEMATICS_OLD + 'WST02_01_que_20210304.pdf',
      IAL_MATHEMATICS_OLD + 'WST02_01_msc_20210304.pdf',
    ],
    '2020-10': [
      IAL_MATHEMATICS_OLD + 'WST02_01_que_20201015.pdf',
      IAL_MATHEMATICS_OLD + 'WST02_01_msc_20210113.pdf',
    ],
  },
  '9bi0-01': {
    '2025-06': [AL_BIOLOGY + '9bi0-01-que-20250606.pdf', AL_BIOLOGY + '9bi0-01-rms-20250814.pdf'],
    '2024-06': [AL_BIOLOGY + '9bi0-01-que-20240606.pdf', AL_BIOLOGY + '9bi0-01-rms-20240815.pdf'],
    '2023-06': [AL_BIOLOGY + '9bi0-01-que-20230608.pdf', AL_BIOLOGY + '9bi0-01-rms-20230817.pdf'],
    '2022-06': [AL_BIOLOGY + '9bi0-01-que-20220610.pdf', AL_BIOLOGY + '9bi0-01-rms-20220818.pdf'],
    '2021-11': [AL_BIOLOGY + '9BI0_01_que_20211012.pdf', AL_BIOLOGY + '9BI0_01_rms_20211216.pdf'],
    '2020-11': [AL_BIOLOGY + '9BI0_01_que_20201013.pdf', AL_BIOLOGY + '9BI0_01_msc_20201217.pdf'],
  },
  '9bi0-02': {
    '2025-06': [AL_BIOLOGY + '9bi0-02-que-20250614.pdf', AL_BIOLOGY + '9bi0-02-rms-20250814.pdf'],
    '2024-06': [AL_BIOLOGY + '9bi0-02-que-20240615.pdf', AL_BIOLOGY + '9bi0-02-rms-20240815.pdf'],
    '2023-06': [AL_BIOLOGY + '9bi0-02-que-20230617.pdf', AL_BIOLOGY + '9bi0-02-rms-20230817.pdf'],
    '2021-11': [AL_BIOLOGY + '9BI0_02_que_20211016.pdf', AL_BIOLOGY + '9BI0_02_rms_20211216.pdf'],
    '2020-11': [AL_BIOLOGY + '9BI0_02_que_20201017.pdf', AL_BIOLOGY + '9BI0_02_msc_20201217.pdf'],
  },
  '9bi0-03': {
    '2025-06': [AL_BIOLOGY + '9bi0-03-que-20250619.pdf', AL_BIOLOGY + '9bi0-03-rms-20250814.pdf'],
    '2024-06': [AL_BIOLOGY + '9bi0-03-que-20240620.pdf', AL_BIOLOGY + '9bi0-03-rms-20240815.pdf'],
    '2023-06': [AL_BIOLOGY + '9bi0-03-que-20230622.pdf', AL_BIOLOGY + '9bi0-03-rms-20230817.pdf'],
    '2022-06': [AL_BIOLOGY + '9bi0-03-que-20220625.pdf', AL_BIOLOGY + '9bi0-03-rms-20220818.pdf'],
    '2021-11': [AL_BIOLOGY + '9BI0_03_que_20211020.pdf', AL_BIOLOGY + '9BI0_03_rms_20211216.pdf'],
    '2020-11': [AL_BIOLOGY + '9BI0_03_que_20201021.pdf', AL_BIOLOGY + '9BI0_03_msc_20201217.pdf'],
  },
  '9bs0-01': {
    '2025-06': [AL_BUSINESS + '9bs0-01-que-20250515.pdf', AL_BUSINESS + '9bs0-01-rms-20250814.pdf'],
    '2024-06': [AL_BUSINESS + '9bs0-01-que-20240515.pdf', AL_BUSINESS + '9bs0-01-rms-20240815.pdf'],
    '2023-06': [AL_BUSINESS + '9bs0-01-que-20230524.pdf', AL_BUSINESS + '9bs0-01-rms-20230817.pdf'],
    '2022-06': [AL_BUSINESS + '9bs0-01-que-20220526.pdf', AL_BUSINESS + '9bs0-01-rms-20220818.pdf'],
    '2021-11': [AL_BUSINESS + '9BS0_01_que_20211008.pdf', AL_BUSINESS + '9BS0_01_rms_20211216.pdf'],
    '2020-11': [AL_BUSINESS + '9BS0_01_que_20201009.pdf', AL_BUSINESS + '9BS0_01_msc_20201217.pdf'],
  },
  '9bs0-02': {
    '2025-06': [AL_BUSINESS + '9bs0-02-que-20250521.pdf', AL_BUSINESS + '9bs0-02-rms-20250814.pdf'],
    '2024-06': [AL_BUSINESS + '9bs0-02-que-20240522.pdf', AL_BUSINESS + '9bs0-02-rms-20240815.pdf'],
    '2023-06': [AL_BUSINESS + '9bs0-02-que-20230608.pdf', AL_BUSINESS + '9bs0-02-rms-20230817.pdf'],
    '2022-06': [AL_BUSINESS + '9bs0-02-que-20220610.pdf', AL_BUSINESS + '9bs0-02-rms-20220818.pdf'],
    '2021-11': [AL_BUSINESS + '9BS0_02_que_20211014.pdf', AL_BUSINESS + '9bs0-02-rms-20211216.pdf'],
    '2020-11': [AL_BUSINESS + '9BS0_02_que_20201015.pdf', AL_BUSINESS + '9bs0-02-msc-20201217.pdf'],
  },
  '9bs0-03': {
    '2025-06': [AL_BUSINESS + '9bs0-03-que-20250610.pdf', AL_BUSINESS + '9bs0-03-rms-20250814.pdf'],
    '2024-06': [AL_BUSINESS + '9bs0-03-que-20240607.pdf', AL_BUSINESS + '9bs0-03-rms-20240815.pdf'],
    '2023-06': [AL_BUSINESS + '9bs0-03-que-20230615.pdf', AL_BUSINESS + '9bs0-03-rms-20230817.pdf'],
    '2022-06': [AL_BUSINESS + '9bs0-03-que-20220617.pdf', AL_BUSINESS + '9bs0-03-rms-20220818.pdf'],
    '2021-11': [AL_BUSINESS + '9BS0_03_que_20211019.pdf', AL_BUSINESS + '9BS0_03_rms_20211216.pdf'],
    '2020-11': [AL_BUSINESS + '9BS0_03_que_20201020.pdf', AL_BUSINESS + '9bs0-03-msc-20201217.pdf'],
  },
  '9ch0-01': {
    '2025-06': [
      AL_CHEMISTRY + '9ch0-01-que-20250611.pdf',
      AL_CHEMISTRY + '9ch0-01-rms-20250814.pdf',
    ],
    '2024-06': [
      AL_CHEMISTRY + '9ch0-01-que-20240611.pdf',
      AL_CHEMISTRY + '9ch0-01-rms-20240815.pdf',
    ],
    '2023-06': [
      AL_CHEMISTRY + '9ch0-01-que-20230613.pdf',
      AL_CHEMISTRY + '9ch0-01-rms-20230817.pdf',
    ],
    '2022-06': [
      AL_CHEMISTRY + '9ch0-01-que-20220614.pdf',
      AL_CHEMISTRY + '9ch0-01-rms-20220818.pdf',
    ],
    '2021-11': [
      AL_CHEMISTRY + '9CH0_01_que_20211006.pdf',
      AL_CHEMISTRY + '9CH0_01_rms_20211216.pdf',
    ],
    '2020-11': [
      AL_CHEMISTRY + '9CH0_01_que_20201007.pdf',
      AL_CHEMISTRY + '9CH0_01_msc_20201217.pdf',
    ],
  },
  '9ch0-02': {
    '2025-06': [
      AL_CHEMISTRY + '9ch0-02-que-20250617.pdf',
      AL_CHEMISTRY + '9ch0-02-rms-20250814.pdf',
    ],
    '2024-06': [
      AL_CHEMISTRY + '9ch0-02-que-20240619.pdf',
      AL_CHEMISTRY + '9ch0-02-rms-20240815.pdf',
    ],
    '2023-06': [
      AL_CHEMISTRY + '9ch0-02-que-20230620.pdf',
      AL_CHEMISTRY + '9ch0-02-rms-20230817.pdf',
    ],
    '2022-06': [
      AL_CHEMISTRY + '9ch0-02-que-20220621.pdf',
      AL_CHEMISTRY + '9ch0-02-rms-20220818.pdf',
    ],
    '2021-11': [
      AL_CHEMISTRY + '9CH0_02_que_20211013.pdf',
      AL_CHEMISTRY + '9CH0_02_rms_20211216.pdf',
    ],
    '2020-11': [
      AL_CHEMISTRY + '9CH0_02_que_20201014.pdf',
      AL_CHEMISTRY + '9CH0_02_msc_20201217.pdf',
    ],
  },
  '9ch0-03': {
    '2025-06': [
      AL_CHEMISTRY + '9ch0-03-que-20250621.pdf',
      AL_CHEMISTRY + '9ch0-03-rms-20250814.pdf',
    ],
    '2024-06': [
      AL_CHEMISTRY + '9ch0-03-que-20240622.pdf',
      AL_CHEMISTRY + '9ch0-03-rms-20240815.pdf',
    ],
    '2023-06': [
      AL_CHEMISTRY + '9ch0-03-que-20230624.pdf',
      AL_CHEMISTRY + '9ch0-03-rms-20230817.pdf',
    ],
    '2022-06': [
      AL_CHEMISTRY + '9ch0-03-que-20220624.pdf',
      AL_CHEMISTRY + '9ch0-03-rms-20220818.pdf',
    ],
    '2021-11': [
      AL_CHEMISTRY + '9CH0_03_que_20211019.pdf',
      AL_CHEMISTRY + '9CH0_03_rms_20211216.pdf',
    ],
    '2020-11': [
      AL_CHEMISTRY + '9CH0_03_que_20201020.pdf',
      AL_CHEMISTRY + '9CH0_03_msc_20201217.pdf',
    ],
  },
  '9ec0-01': {
    '2025-06': [
      AL_ECONOMICS + '9ec0-01-que-20250513.pdf',
      AL_ECONOMICS + '9ec0-01-rms-20250814.pdf',
    ],
    '2024-06': [
      AL_ECONOMICS + '9ec0-01-que-20240516.pdf',
      AL_ECONOMICS + '9ec0-01-rms-20240815.pdf',
    ],
    '2023-06': [
      AL_ECONOMICS + '9ec0-01-que-20230519.pdf',
      AL_ECONOMICS + '9ec0-01-rms-20230817.pdf',
    ],
    '2022-06': [
      AL_ECONOMICS + '9ec0-01-que-20220524.pdf',
      AL_ECONOMICS + '9ec0-01-rms-20220818.pdf',
    ],
    '2021-11': [
      AL_ECONOMICS + '9EC0_01_que_20211005.pdf',
      AL_ECONOMICS + '9EC0_01_rms_20211216.pdf',
    ],
    '2020-11': [
      AL_ECONOMICS + '9EC0_01_que_20201006.pdf',
      AL_ECONOMICS + '9ec0-01-msc-20201217.pdf',
    ],
  },
  '9ec0-02': {
    '2025-06': [
      AL_ECONOMICS + '9ec0-02-que-20250520.pdf',
      AL_ECONOMICS + '9ec0-02-rms-20250814.pdf',
    ],
    '2024-06': [
      AL_ECONOMICS + '9ec0-02-que-20240521.pdf',
      AL_ECONOMICS + '9ec0-02-rms-20240815.pdf',
    ],
    '2023-06': [
      AL_ECONOMICS + '9ec0-02-que-20230523.pdf',
      AL_ECONOMICS + '9ec0-02-rms-20230817.pdf',
    ],
    '2022-06': [
      AL_ECONOMICS + '9ec0-02-que-20220607.pdf',
      AL_ECONOMICS + '9ec0-02-rms-20220818.pdf',
    ],
    '2020-11': [
      AL_ECONOMICS + '9EC0_02_que_20201010.pdf',
      AL_ECONOMICS + '9ec0-02-msc-202001217.pdf',
    ],
  },
  '9ec0-03': {
    '2025-06': [
      AL_ECONOMICS + '9ec0-03-que-20250606.pdf',
      AL_ECONOMICS + '9ec0-03-rms-20250814.pdf',
    ],
    '2024-06': [
      AL_ECONOMICS + '9ec0-03-que-20240608.pdf',
      AL_ECONOMICS + '9ec0-03-rms-20240815.pdf',
    ],
    '2023-06': [
      AL_ECONOMICS + '9ec0-03-que-20230606.pdf',
      AL_ECONOMICS + '9ec0-03-rms-20230817.pdf',
    ],
    '2022-06': [
      AL_ECONOMICS + '9ec0-03-que-20220614.pdf',
      AL_ECONOMICS + '9ec0-03-rms-20220818.pdf',
    ],
    '2020-11': [
      AL_ECONOMICS + '9EC0_03_que_20201016.pdf',
      AL_ECONOMICS + '9ec0-03-msc-202001217.pdf',
    ],
  },
  '9fm0-01': {
    '2025-06': [
      AL_MATHEMATICS + '9fm0-01-que-20250521.pdf',
      AL_MATHEMATICS + '9fm0-01-rms-20250814.pdf',
    ],
    '2024-06': [
      AL_MATHEMATICS + '9fm0-01-que-20240523.pdf',
      AL_MATHEMATICS + '9fm0-01-rms-20240815.pdf',
    ],
    '2023-06': [
      AL_MATHEMATICS + '9fm0-01-que-20230526.pdf',
      AL_MATHEMATICS + '9fm0-01-rms-20230817.pdf',
    ],
    '2022-06': [
      AL_MATHEMATICS + '9fm0-01-que-20220526.pdf',
      AL_MATHEMATICS + '9fm0-01-rms-20220818.pdf',
    ],
    '2021-11': [
      AL_MATHEMATICS + '9FM0_01_que_20211005.pdf',
      AL_MATHEMATICS + '9FM0_01_rms_20211216.pdf',
    ],
    '2020-11': [
      AL_MATHEMATICS + '9FM0_01_que_20201006.pdf',
      AL_MATHEMATICS + '9FM0_01_msc_20201217.pdf',
    ],
  },
  '9fm0-02': {
    '2025-06': [
      AL_MATHEMATICS + '9fm0-02-que-20250523.pdf',
      AL_MATHEMATICS + '9fm0-02-rms-20250814.pdf',
    ],
    '2024-06': [
      AL_MATHEMATICS + '9fm0-02-que-20240604.pdf',
      AL_MATHEMATICS + '9fm0-02-rms-20240815.pdf',
    ],
    '2023-06': [
      AL_MATHEMATICS + '9fm0-02-que-20230606.pdf',
      AL_MATHEMATICS + '9fm0-02-rms-20230817.pdf',
    ],
    '2022-06': [
      AL_MATHEMATICS + '9fm0-02-que-20220609.pdf',
      AL_MATHEMATICS + '9fm0-02-rms-20220818.pdf',
    ],
    '2021-11': [
      AL_MATHEMATICS + '9FM0_02_que_20211008.pdf',
      AL_MATHEMATICS + '9FM0_02_rms_20211216.pdf',
    ],
    '2020-11': [
      AL_MATHEMATICS + '9FM0_02_que_20201009.pdf',
      AL_MATHEMATICS + '9FM0_02_msc_20201217.pdf',
    ],
  },
  '9fm0-fm1': {
    '2025-06': [
      AL_MATHEMATICS + '9fm0-3c-que-20250607.pdf',
      AL_MATHEMATICS + '9fm0-3c-rms-20250814.pdf',
    ],
    '2024-06': [
      AL_MATHEMATICS + '9fm0-3c-que-20240608.pdf',
      AL_MATHEMATICS + '9fm0-3c-rms-20240815.pdf',
    ],
    '2023-06': [
      AL_MATHEMATICS + '9fm0-3c-que-20230615.pdf',
      AL_MATHEMATICS + '9fm0-3c-rms-20230817.pdf',
    ],
    '2022-06': [
      AL_MATHEMATICS + '9fm0-3c-que-20220623.pdf',
      AL_MATHEMATICS + '9fm0-3c-rms-20220818.pdf',
    ],
    '2021-11': [
      AL_MATHEMATICS + '9FM0_3C_que_20211019.pdf',
      AL_MATHEMATICS + '9FM0_3C_rms_20211216.pdf',
    ],
    '2020-11': [
      AL_MATHEMATICS + '9FM0_3C_que_20201021.pdf',
      AL_MATHEMATICS + '9fm0-3c-msc-20201217.pdf',
    ],
  },
  '9fm0-fs1': {
    '2025-06': [
      AL_MATHEMATICS + '9fm0-3b-que-20250614.pdf',
      AL_MATHEMATICS + '9fm0-3b-rms-20250814.pdf',
    ],
    '2024-06': [
      AL_MATHEMATICS + '9fm0-3b-que-20240615.pdf',
      AL_MATHEMATICS + '9fm0-3b-rms-20240815.pdf',
    ],
    '2023-06': [
      AL_MATHEMATICS + '9fm0-3b-que-20230617.pdf',
      AL_MATHEMATICS + '9fm0-3b-rms-20230817.pdf',
    ],
    '2022-06': [
      AL_MATHEMATICS + '9fm0-3b-que-20220618.pdf',
      AL_MATHEMATICS + '9fm0-3b-rms-20220818.pdf',
    ],
    '2021-11': [
      AL_MATHEMATICS + '9FM0_3B_que_20211016.pdf',
      AL_MATHEMATICS + '9FM0_3B_rms_20211216.pdf',
    ],
    '2020-11': [
      AL_MATHEMATICS + '9FM0_3B_que_20201017.pdf',
      AL_MATHEMATICS + '9FM0_3B_msc_20201217.pdf',
    ],
  },
  '9ma0-01': {
    '2025-06': [
      AL_MATHEMATICS + '9ma0-01-que-20250605.pdf',
      AL_MATHEMATICS + '9ma0-01-rms-20250814.pdf',
    ],
    '2024-06': [
      AL_MATHEMATICS + '9ma0-01-que-20240605.pdf',
      AL_MATHEMATICS + '9ma0-01-rms-20240815.pdf',
    ],
    '2023-06': [
      AL_MATHEMATICS + '9ma0-01-que-20230607.pdf',
      AL_MATHEMATICS + '9ma0-01-rms-20230817.pdf',
    ],
    '2022-06': [
      AL_MATHEMATICS + '9ma0-01-que-20220608.pdf',
      AL_MATHEMATICS + '9ma0-01-rms-20220818.pdf',
    ],
    '2021-11': [
      AL_MATHEMATICS + '9MA0_01_que_20211007.pdf',
      AL_MATHEMATICS + '9MA0_01_rms_20211216.pdf',
    ],
    '2020-11': [
      AL_MATHEMATICS + '9MA0_01_que_20201008.pdf',
      AL_MATHEMATICS + '9MA0_01_msc_20201217.pdf',
    ],
  },
  '9ma0-02': {
    '2025-06': [
      AL_MATHEMATICS + '9ma0-02-que-20250613.pdf',
      AL_MATHEMATICS + '9ma0-02-rms-20250814.pdf',
    ],
    '2024-06': [
      AL_MATHEMATICS + '9ma0-02-que-20240612.pdf',
      AL_MATHEMATICS + '9ma0-02-rms-20240815.pdf',
    ],
    '2023-06': [
      AL_MATHEMATICS + '9ma0-02-que-20230614.pdf',
      AL_MATHEMATICS + '9ma0-02-rms-20230817.pdf',
    ],
    '2022-06': [
      AL_MATHEMATICS + '9ma0-02-que-20220615.pdf',
      AL_MATHEMATICS + '9ma0-02-rms-20220818.pdf',
    ],
    '2021-11': [
      AL_MATHEMATICS + '9MA0_02_que_20211014.pdf',
      AL_MATHEMATICS + '9MA0_02_rms_20211216.pdf',
    ],
    '2020-11': [
      AL_MATHEMATICS + '9MA0_02_que_20201015.pdf',
      AL_MATHEMATICS + '9MA0_02_msc_20201217.pdf',
    ],
  },
  '9ph0-01': {
    '2025-06': [AL_PHYSICS + '9ph0-01-que-20250524.pdf', AL_PHYSICS + '9ph0-01-rms-20250814.pdf'],
    '2024-06': [AL_PHYSICS + '9ph0-01-que-20240525.pdf', AL_PHYSICS + '9ph0-01-rms-20240815.pdf'],
    '2023-06': [AL_PHYSICS + '9ph0-01-que-20230525.pdf', AL_PHYSICS + '9ph0-01-rms-20230817.pdf'],
    '2022-06': [AL_PHYSICS + '9ph0-01-que-20220527.pdf', AL_PHYSICS + '9ph0-01-rms-20220818.pdf'],
    '2021-11': [AL_PHYSICS + '9PH0_01_que_20211009.pdf', AL_PHYSICS + '9ph0-01-rms-20211216.pdf'],
    '2020-11': [AL_PHYSICS + '9PH0_01_que_20201010.pdf', AL_PHYSICS + '9PH0_01_msc_20201217.pdf'],
  },
  '9ph0-02': {
    '2025-06': [AL_PHYSICS + '9ph0-02-que-20250610.pdf', AL_PHYSICS + '9ph0-02-rms-20250814.pdf'],
    '2024-06': [AL_PHYSICS + '9ph0-02-que-20240607.pdf', AL_PHYSICS + '9ph0-02-rms-20240815.pdf'],
    '2023-06': [AL_PHYSICS + '9ph0-02-que-20230610.pdf', AL_PHYSICS + '9ph0-02-rms-20230817.pdf'],
    '2022-06': [AL_PHYSICS + '9ph0-02-que-20220611.pdf', AL_PHYSICS + '9ph0-02-rms-20220818.pdf'],
    '2021-11': [AL_PHYSICS + '9PH0_02_que_20211015.pdf', AL_PHYSICS + '9PH0_02_rms_20211216.pdf'],
    '2020-11': [AL_PHYSICS + '9PH0_02_que_20201016.pdf', AL_PHYSICS + '9PH0_02_msc_20201217.pdf'],
  },
  '9ph0-03': {
    '2025-06': [AL_PHYSICS + '9ph0-03-que-20250618.pdf', AL_PHYSICS + '9ph0-03-rms-20250814.pdf'],
    '2024-06': [AL_PHYSICS + '9ph0-03-que-20240618.pdf', AL_PHYSICS + '9ph0-03-rms-20240815.pdf'],
    '2023-06': [AL_PHYSICS + '9ph0-03-que-20230616.pdf', AL_PHYSICS + '9ph0-03-rms-20230817.pdf'],
    '2022-06': [AL_PHYSICS + '9ph0-03-que-20220617.pdf', AL_PHYSICS + '9ph0-03-rms-20220818.pdf'],
    '2021-11': [AL_PHYSICS + '9PH0_03_que_20211021.pdf', AL_PHYSICS + '9PH0_03_rms_20211216.pdf'],
    '2020-11': [AL_PHYSICS + '9PH0_03_que_20201022.pdf', AL_PHYSICS + '9PH0_03_msc_20201217.pdf'],
  },
  '9pl0-01': {
    '2025-06': [AL_POLITICS + '9pl0-01-que-20250521.pdf', AL_POLITICS + '9pl0-01-rms-20250814.pdf'],
    '2024-06': [AL_POLITICS + '9pl0-01-que-20240522.pdf', AL_POLITICS + '9pl0-01-rms-20240815.pdf'],
    '2023-06': [AL_POLITICS + '9pl0-01-que-20230524.pdf', AL_POLITICS + '9pl0-01-rms-20230817.pdf'],
    '2022-06': [AL_POLITICS + '9pl0-01-que-20220526.pdf', AL_POLITICS + '9pl0-01-rms-20220818.pdf'],
    '2021-11': [AL_POLITICS + '9PL0_01_que_20211005.pdf', AL_POLITICS + '9PL0_01_rms_20211216.pdf'],
    '2020-11': [AL_POLITICS + '9PL0_01_que_20201006.pdf', AL_POLITICS + '9PL0_01_msc_20201217.pdf'],
  },
  '9pl0-02': {
    '2025-06': [AL_POLITICS + '9pl0-02-que-20250606.pdf', AL_POLITICS + '9pl0-02-rms-20250814.pdf'],
    '2024-06': [AL_POLITICS + '9pl0-02-que-20240606.pdf', AL_POLITICS + '9pl0-02-rms-20240815.pdf'],
    '2023-06': [AL_POLITICS + '9pl0-02-que-20230608.pdf', AL_POLITICS + '9pl0-02-rms-20230817.pdf'],
    '2022-06': [AL_POLITICS + '9pl0-02-que-20220610.pdf', AL_POLITICS + '9pl0-02-rms-20220818.pdf'],
    '2021-11': [AL_POLITICS + '9PL0_02_que_20211008.pdf', AL_POLITICS + '9PL0_02_rms_20211216.pdf'],
    '2020-11': [AL_POLITICS + '9PL0_02_que_20201009.pdf', AL_POLITICS + '9PL0_02_msc_20201217.pdf'],
  },
  '9pl0-03': {
    '2025-06': [AL_POLITICS + '9pl0-3a-que-20250611.pdf', AL_POLITICS + '9pl0-3a-rms-20250814.pdf'],
    '2024-06': [AL_POLITICS + '9pl0-3a-que-20240615.pdf', AL_POLITICS + '9pl0-3a-rms-20240815.pdf'],
    '2023-06': [AL_POLITICS + '9pl0-3a-que-20230617.pdf', AL_POLITICS + '9pl0-3a-rms-20230817.pdf'],
    '2022-06': [AL_POLITICS + '9pl0-3a-que-20220620.pdf', AL_POLITICS + '9pl0-3a-rms-20220818.pdf'],
    '2021-11': [AL_POLITICS + '9PL0_3A_que_20211013.pdf', AL_POLITICS + '9PL0_3A_rms_20211216.pdf'],
    '2020-11': [AL_POLITICS + '9PL0_3A_que_20201014.pdf', AL_POLITICS + '9PL0_3A_msc_20201217.pdf'],
  },
  '9ps0-01': {
    '2025-06': [
      AL_PSYCHOLOGY + '9ps0-01-que-20250517.pdf',
      AL_PSYCHOLOGY + '9ps0-01-rms-20250814.pdf',
    ],
    '2024-06': [
      AL_PSYCHOLOGY + '9ps0-01-que-20240518.pdf',
      AL_PSYCHOLOGY + '9ps0-01-rms-20240815.pdf',
    ],
    '2023-06': [
      AL_PSYCHOLOGY + '9ps0-01-que-20230520.pdf',
      AL_PSYCHOLOGY + '9ps0-01-rms-20230817.pdf',
    ],
    '2022-06': [
      AL_PSYCHOLOGY + '9ps0-01-que-20220525.pdf',
      AL_PSYCHOLOGY + '9ps0-01-rms-20220818.pdf',
    ],
    '2021-11': [
      AL_PSYCHOLOGY + '9PS0_01_que_20211005.pdf',
      AL_PSYCHOLOGY + '9ps0-01-rms-20211216.pdf',
    ],
    '2020-11': [
      AL_PSYCHOLOGY + '9PS0_01_que_20201006.pdf',
      AL_PSYCHOLOGY + '9PS0_01_msc_20201217.pdf',
    ],
  },
  '9ps0-02': {
    '2025-06': [
      AL_PSYCHOLOGY + '9ps0-02-que-20250522.pdf',
      AL_PSYCHOLOGY + '9ps0-02-rms-20250814.pdf',
    ],
    '2024-06': [
      AL_PSYCHOLOGY + '9ps0-02-que-20240523.pdf',
      AL_PSYCHOLOGY + '9ps0-02-rms-20240815.pdf',
    ],
    '2023-06': [
      AL_PSYCHOLOGY + '9ps0-02-que-20230526.pdf',
      AL_PSYCHOLOGY + '9ps0-02-rms-20230917.pdf',
    ],
    '2022-06': [
      AL_PSYCHOLOGY + '9ps0-02-que-20220609.pdf',
      AL_PSYCHOLOGY + '9ps0-02-rms-20220818.pdf',
    ],
    '2021-11': [
      AL_PSYCHOLOGY + '9PS0_02_que_20211009.pdf',
      AL_PSYCHOLOGY + '9PS0_02_rms_20211216.pdf',
    ],
    '2020-11': [
      AL_PSYCHOLOGY + '9PS0_02_que_20201010.pdf',
      AL_PSYCHOLOGY + '9PS0_02_msc_20201217.pdf',
    ],
  },
  '9ps0-03': {
    '2025-06': [
      AL_PSYCHOLOGY + '9ps0-03-que-20250610.pdf',
      AL_PSYCHOLOGY + '9ps0-03-rms-20250814.pdf',
    ],
    '2024-06': [
      AL_PSYCHOLOGY + '9ps0-03-que-20240604.pdf',
      AL_PSYCHOLOGY + '9ps0-03-rms-20240815.pdf',
    ],
    '2023-06': [
      AL_PSYCHOLOGY + '9ps0-03-que-20230606.pdf',
      AL_PSYCHOLOGY + '9ps0-03-rms-20230817.pdf',
    ],
    '2022-06': [
      AL_PSYCHOLOGY + '9ps0-03-que-20220617.pdf',
      AL_PSYCHOLOGY + '9ps0-03-rms-20220818.pdf',
    ],
    '2021-11': [
      AL_PSYCHOLOGY + '9PS0_03_que_20211015.pdf',
      AL_PSYCHOLOGY + '9ps0-03-rms-20211216.pdf',
    ],
    '2020-11': [
      AL_PSYCHOLOGY + '9PS0_03_que_20201016.pdf',
      AL_PSYCHOLOGY + '9PS0_03_msc_20201217.pdf',
    ],
  },
};
