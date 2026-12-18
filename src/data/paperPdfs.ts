/**
 * Past papers we can open directly: paper id → series → [question paper, mark scheme], as paths
 * under https://qualifications.pearson.com/content/dam/pdf/ (read through getPaperPdfs()).
 *
 * Pearson Edexcel International A Level Maths and Further Maths, standard papers only (no regional
 * "A"/"R" versions), Jan 2020 – Oct 2025. Taken from Pearson's own course-materials page on
 * 2026-12-19; every file was opened and returned a PDF. Only Pearson's public folder: papers still
 * behind its teacher login (2026 series, `/content/dam/secure/`) are left out, and so are five sittings
 * whose Pearson links were broken. Guarded by data/__tests__/paperPdfs.test.ts.
 *
 * File names are Pearson's and are not consistent (case, _ vs -, rms vs msc): never "fix" them.
 */
const IAL_MATHS = 'International-Advanced-Level/Mathematics/2018/Exam-materials/';
const IAL_MATHS_OLD = 'International%20Advanced%20Level/Mathematics/2018/Exam-materials/';

export const PAPER_PDFS: Record<string, Record<string, readonly [string, string]>> = {
  wfm01: {
    '2025-06': [IAL_MATHS + 'wfm01-01-que-20250523.pdf', IAL_MATHS + 'wfm01-01-rms-20250814.pdf'],
    '2025-01': [IAL_MATHS + 'wfm01-01-que-20250115.pdf', IAL_MATHS + 'wfm01-01-rms-20250306.pdf'],
    '2024-06': [IAL_MATHS + 'wfm01-01-que-20240524.pdf', IAL_MATHS + 'wfm01-01-rms-20240815.pdf'],
    '2024-01': [IAL_MATHS + 'wfm01-01-que-20240113.pdf', IAL_MATHS + 'wfm01-01-rms-20240307.pdf'],
    '2023-06': [IAL_MATHS + 'wfm01-01-que-20230531.pdf', IAL_MATHS + 'wfm01-01-rms-20230817.pdf'],
    '2023-01': [
      IAL_MATHS_OLD + 'wfm01-01-que-20230112.pdf',
      IAL_MATHS_OLD + 'wfm01-01-rms-20230302.pdf',
    ],
    '2022-06': [
      IAL_MATHS_OLD + 'wfm01-01-que-20220524.pdf',
      IAL_MATHS_OLD + 'wfm01-01-rms-20220818.pdf',
    ],
    '2022-01': [
      IAL_MATHS_OLD + 'WFM01_01_que_20220115.pdf',
      IAL_MATHS_OLD + 'WFM01_01_rms_20220303.pdf',
    ],
    '2021-10': [
      IAL_MATHS_OLD + 'WFM01_01_que_20211015.pdf',
      IAL_MATHS_OLD + 'WFM01_01_rms_20220113.pdf',
    ],
    '2021-01': [
      IAL_MATHS_OLD + 'WFM01_01_que_20210304.pdf',
      IAL_MATHS_OLD + 'WFM01_01_msc_20210304.pdf',
    ],
  },
  wfm02: {
    '2025-06': [IAL_MATHS + 'wfm02-01-que-20250604.pdf', IAL_MATHS + 'wfm02-01-rms-20250814.pdf'],
    '2025-01': [IAL_MATHS + 'wfm02-01-que-20250121.pdf', IAL_MATHS + 'wfm02-01-rms-20250306.pdf'],
    '2024-06': [IAL_MATHS + 'wfm02-01-que-20240605.pdf', IAL_MATHS + 'wfm02-01-rms-20240815.pdf'],
    '2024-01': [IAL_MATHS + 'wfm02-01-que-20240116.pdf', IAL_MATHS + 'wfm02-01-rms-20240307.pdf'],
    '2023-06': [IAL_MATHS + 'wfm02-01-que-20230609.pdf', IAL_MATHS + 'wfm02-01-rms-20230817.pdf'],
    '2023-01': [
      IAL_MATHS_OLD + 'wfm02-01-que-20230119.pdf',
      IAL_MATHS_OLD + 'wfm02-01-rms-20230302.pdf',
    ],
    '2022-06': [
      IAL_MATHS_OLD + 'wfm02-01-que-20220608.pdf',
      IAL_MATHS_OLD + 'wfm02-01-rms-20220818.pdf',
    ],
    '2021-06': [
      IAL_MATHS_OLD + 'WFM02_01_que_20210427.pdf',
      IAL_MATHS_OLD + 'WFM02_01_rms_20210604.pdf',
    ],
    '2021-01': [
      IAL_MATHS_OLD + 'WFM02_01_que_20210304.pdf',
      IAL_MATHS_OLD + 'WFM02_01_msc_20210304.pdf',
    ],
    '2020-10': [
      IAL_MATHS_OLD + 'WFM02_01_que_20201010.pdf',
      IAL_MATHS_OLD + 'WFM02_01_msc_20210113.pdf',
    ],
  },
  wfm03: {
    '2025-06': [IAL_MATHS + 'wfm03-01-que-20250611.pdf', IAL_MATHS + 'wfm03-01-rms-20250814.pdf'],
    '2025-01': [IAL_MATHS + 'wfm03-01-que-20250125.pdf', IAL_MATHS + 'wfm03-01-rms-20250306.pdf'],
    '2024-06': [IAL_MATHS + 'wfm03-01-que-20240612.pdf', IAL_MATHS + 'wfm03-01-rms-20240815.pdf'],
    '2024-01': [IAL_MATHS + 'wfm03-01-que-20240123.pdf', IAL_MATHS + 'wfm03-01-rms-20240307.pdf'],
    '2023-06': [IAL_MATHS + 'wfm03-01-que-20230616.pdf', IAL_MATHS + 'wfm03-01-rms-20230817.pdf'],
    '2023-01': [
      IAL_MATHS_OLD + 'wfm03-01-que-20230405-updated.pdf',
      IAL_MATHS_OLD + 'wfm03-01-rms-20230302-updated.pdf',
    ],
    '2022-06': [
      IAL_MATHS_OLD + 'wfm03-01-que-20220615.pdf',
      IAL_MATHS_OLD + 'wfm03-01-rms-20220818.pdf',
    ],
    '2022-01': [
      IAL_MATHS_OLD + 'WFM03_01_que_20220113.pdf',
      IAL_MATHS_OLD + 'WFM03_01_rms_20220303.pdf',
    ],
    '2021-10': [
      IAL_MATHS_OLD + 'wfm03-01-que-20211027.pdf',
      IAL_MATHS_OLD + 'WFM03_01_rms_20220113.pdf',
    ],
    '2021-06': [
      IAL_MATHS_OLD + 'WFM03_01_que_20210507.pdf',
      IAL_MATHS_OLD + 'WFM03_01_rms_20210604.pdf',
    ],
    '2021-01': [
      IAL_MATHS_OLD + 'WFM03_01_que_20210304.pdf',
      IAL_MATHS_OLD + 'WFM03_01_msc_20210304.pdf',
    ],
  },
  wma11: {
    '2025-10': [IAL_MATHS + 'wma11-01-que-20251010.pdf', IAL_MATHS + 'wma11-01-rms-20260122.pdf'],
    '2025-06': [IAL_MATHS + 'wma11-01-que-20250509.pdf', IAL_MATHS + 'wma11-01-rms-20250814.pdf'],
    '2025-01': [IAL_MATHS + 'wma11-01-que-20250110.pdf', IAL_MATHS + 'wma11-01-rms-20250306.pdf'],
    '2024-10': [IAL_MATHS + 'wma11-01-que-20241010.pdf', IAL_MATHS + 'wma11-01-rms-20250116.pdf'],
    '2024-06': [IAL_MATHS + 'wma11-01-que-20240510.pdf', IAL_MATHS + 'wma11-01-rms-20240815.pdf'],
    '2024-01': [IAL_MATHS + 'wma11-01-que-20240110.pdf', IAL_MATHS + 'wma11-01-rms-20240307.pdf'],
    '2023-10': [IAL_MATHS + 'wma11-01-que-20231010.pdf', IAL_MATHS + 'wma11-01-rms-20240118.pdf'],
    '2023-06': [IAL_MATHS + 'wma11-01-que-20230510.pdf', IAL_MATHS + 'wma11-01-rms-20230817.pdf'],
    '2023-01': [
      IAL_MATHS_OLD + 'wma11-01-que-20230110.pdf',
      IAL_MATHS_OLD + 'wma11-01-rms-20230302.pdf',
    ],
    '2022-10': [
      IAL_MATHS_OLD + 'wma11-01-que-20221011.pdf',
      IAL_MATHS_OLD + 'wma11-01-rms-20230112.pdf',
    ],
    '2022-06': [
      IAL_MATHS_OLD + 'wma11-01-que-20220513.pdf',
      IAL_MATHS_OLD + 'wma11-01-rms-20220818.pdf',
    ],
    '2022-01': [
      IAL_MATHS_OLD + 'WMA11_01_que_20220112.pdf',
      IAL_MATHS_OLD + 'wma11-01-rms-20220303.pdf',
    ],
    '2021-10': [
      IAL_MATHS_OLD + 'WMA11_01_que_20211008.pdf',
      IAL_MATHS_OLD + 'WMA11_01_rms_20220113.pdf',
    ],
    '2021-06': [
      IAL_MATHS_OLD + 'wma11-01-que-20210422.pdf',
      IAL_MATHS_OLD + 'WMA11_01_rms_20210604.pdf',
    ],
    '2021-01': [
      IAL_MATHS_OLD + 'WMA11_01_que_20210304.pdf',
      IAL_MATHS_OLD + 'wma11-01-msc-20210304.pdf',
    ],
    '2020-10': [
      IAL_MATHS_OLD + 'WMA11_01_que_20201020.pdf',
      IAL_MATHS_OLD + 'WMA11_01_msc_20210113.pdf',
    ],
    '2020-01': [
      IAL_MATHS_OLD + 'wma11-01-que-20200305.pdf',
      IAL_MATHS_OLD + 'WMA11_01_rms_20200305.pdf',
    ],
  },
  wma12: {
    '2025-10': [IAL_MATHS + 'wma12-01-que-20251016.pdf', IAL_MATHS + 'wma12-01-rms-20260122.pdf'],
    '2025-06': [IAL_MATHS + 'wma12-01-que-20250514.pdf', IAL_MATHS + 'wma12-01-rms-20250814.pdf'],
    '2025-01': [IAL_MATHS + 'wma12-01-que-20250114.pdf', IAL_MATHS + 'wma12-01-rms-20250306.pdf'],
    '2024-10': [IAL_MATHS + 'wma12-01-que-20241016.pdf', IAL_MATHS + 'wma12-01-rms-20250116.pdf'],
    '2024-06': [IAL_MATHS + 'wma12-01-que-20240515.pdf', IAL_MATHS + 'wma12-01-rms-20240815.pdf'],
    '2024-01': [IAL_MATHS + 'wma12-01-que-20240117.pdf', IAL_MATHS + 'wma12-01-rms-20240307.pdf'],
    '2023-10': [IAL_MATHS + 'wma12-01-que-20231014.pdf', IAL_MATHS + 'wma12-01-rms-20240118.pdf'],
    '2023-06': [IAL_MATHS + 'wma12-01-que-20230519.pdf', IAL_MATHS + 'wma12-01-rms-20230817.pdf'],
    '2023-01': [
      IAL_MATHS_OLD + 'wma12-01-que-20230117.pdf',
      IAL_MATHS_OLD + 'wma12-01-rms-20230302.pdf',
    ],
    '2022-10': [
      IAL_MATHS_OLD + 'wma12-01-que-20221015.pdf',
      IAL_MATHS_OLD + 'wma12-01-rms-20230112.pdf',
    ],
    '2022-06': [
      IAL_MATHS_OLD + 'wma12-01-que-20220520.pdf',
      IAL_MATHS_OLD + 'wma12-01-rms-20220818.pdf',
    ],
    '2022-01': [
      IAL_MATHS_OLD + 'wma12-01-que-20220119.pdf',
      IAL_MATHS_OLD + 'WMA12_01_rms_20220303.pdf',
    ],
    '2021-10': [
      IAL_MATHS_OLD + 'WMA12_01_que_20211013.pdf',
      IAL_MATHS_OLD + 'WMA12_01_rms_20220113.pdf',
    ],
    '2021-06': [
      IAL_MATHS_OLD + 'wma12-01-que-20210430.pdf',
      IAL_MATHS_OLD + 'WMA12_01_rms_20210604.pdf',
    ],
    '2021-01': [
      IAL_MATHS_OLD + 'WMA12_01_que_20210304.pdf',
      IAL_MATHS_OLD + 'WMA12_01_msc_20210304.pdf',
    ],
    '2020-10': [
      IAL_MATHS_OLD + 'WMA12_01_que_20201022.pdf',
      IAL_MATHS_OLD + 'WMA12_01_msc_20210113.pdf',
    ],
    '2020-01': [
      IAL_MATHS_OLD + 'WMA12_01_que_20200305.pdf',
      IAL_MATHS_OLD + 'wma12-01-rms-20200305.pdf',
    ],
  },
  wma13: {
    '2025-10': [IAL_MATHS + 'wma13-01-que-20251022.pdf', IAL_MATHS + 'wma13-01-rms-20260122.pdf'],
    '2025-06': [IAL_MATHS + 'wma13-01-que-20250530.pdf', IAL_MATHS + 'wma13-01-rms-20250814.pdf'],
    '2025-01': [IAL_MATHS + 'wma13-01-que-20250117.pdf', IAL_MATHS + 'wma13-01-rms-20250306.pdf'],
    '2024-10': [IAL_MATHS + 'wma13-01-que-20241022.pdf', IAL_MATHS + 'wma13-01-rms-20250116.pdf'],
    '2024-06': [IAL_MATHS + 'wma13-01-que-20240531.pdf', IAL_MATHS + 'wma13-01-rms-20240815.pdf'],
    '2024-01': [IAL_MATHS + 'wma13-01-que-20240109.pdf', IAL_MATHS + 'wma13-01-rms-20240307.pdf'],
    '2023-10': [IAL_MATHS + 'wma13-01-que-20231019.pdf', IAL_MATHS + 'wma13-01-rms-20240118.pdf'],
    '2023-06': [IAL_MATHS + 'wma13-01-que-20230601.pdf', IAL_MATHS + 'wma13-01-rms-20230817.pdf'],
    '2023-01': [
      IAL_MATHS_OLD + 'wma13-01-que-20230113.pdf',
      IAL_MATHS_OLD + 'wma13-01-rms-20230302.pdf',
    ],
    '2022-10': [
      IAL_MATHS_OLD + 'wma13-01-que-20221020.pdf',
      IAL_MATHS_OLD + 'wma13-01-rms-20230112.pdf',
    ],
    '2022-06': [
      IAL_MATHS_OLD + 'wma13-01-que-20220527.pdf',
      IAL_MATHS_OLD + 'wma13-01-rms-20220818.pdf',
    ],
    '2022-01': [
      IAL_MATHS_OLD + 'WMA13_01_que_20220114.pdf',
      IAL_MATHS_OLD + 'wma13-01-rms-20220303.pdf',
    ],
    '2021-10': [
      IAL_MATHS_OLD + 'WMA13_01_que_20211022.pdf',
      IAL_MATHS_OLD + 'wma13-01-rms-20220113.pdf',
    ],
    '2021-06': [
      IAL_MATHS_OLD + 'wma13-01-que-20210430.pdf',
      IAL_MATHS_OLD + 'WMA13_01_rms_20210604.pdf',
    ],
    '2021-01': [
      IAL_MATHS_OLD + 'WMA13_01_que_20210304.pdf',
      IAL_MATHS_OLD + 'WMA13_01_msc_20210304.pdf',
    ],
    '2020-10': [
      IAL_MATHS_OLD + 'wma13-01-que-20201009.pdf',
      IAL_MATHS_OLD + 'wma13-01-msc-20210113.pdf',
    ],
    '2020-01': [
      IAL_MATHS_OLD + 'Question-paper-Unit-3-WMA13-%20January-2020.pdf',
      IAL_MATHS_OLD + 'WMA13_01_rms_20200305.pdf',
    ],
  },
  wma14: {
    '2025-10': [IAL_MATHS + 'wma14-01-que-20251029.pdf', IAL_MATHS + 'wma14-01-rms-20260122.pdf'],
    '2025-06': [IAL_MATHS + 'wma14-01-que-20250606.pdf', IAL_MATHS + 'wma14-01-rms-20250814.pdf'],
    '2025-01': [IAL_MATHS + 'wma14-01-que-20250122.pdf', IAL_MATHS + 'wma14-01-rms-20250306.pdf'],
    '2024-10': [IAL_MATHS + 'wma14-01-que-20241029.pdf', IAL_MATHS + 'wma14-01-rms-20250116.pdf'],
    '2024-06': [IAL_MATHS + 'wma14-01-que-20240607.pdf', IAL_MATHS + 'wma14-01-rms-20240815.pdf'],
    '2024-01': [IAL_MATHS + 'wma14-01-que-20240119.pdf', IAL_MATHS + 'wma14-01-rms-20240307.pdf'],
    '2023-10': [IAL_MATHS + 'wma14-01-que-20231024.pdf', IAL_MATHS + 'wma14-01-rms-20240118.pdf'],
    '2023-06': [IAL_MATHS + 'wma14-01-que-20230610.pdf', IAL_MATHS + 'wma14-01-rms-20230817.pdf'],
    '2023-01': [
      IAL_MATHS_OLD + 'wma14-01-que-20230120.pdf',
      IAL_MATHS_OLD + 'wma14-01-rms-20230302.pdf',
    ],
    '2022-10': [
      IAL_MATHS_OLD + 'wma14-01-que-20221025.pdf',
      IAL_MATHS_OLD + 'wma14-01-rms-20230112.pdf',
    ],
    '2022-06': [
      IAL_MATHS_OLD + 'wma14-01-que-20220602.pdf',
      IAL_MATHS_OLD + 'wma14-01-rms-20220818.pdf',
    ],
    '2022-01': [
      IAL_MATHS_OLD + 'WMA14_01_que_20220121.pdf',
      IAL_MATHS_OLD + 'WMA14_01_rms_20220303.pdf',
    ],
    '2021-10': [
      IAL_MATHS_OLD + 'WMA14_01_que_20211029.pdf',
      IAL_MATHS_OLD + 'WMA14_01_rms_20220113.pdf',
    ],
    '2021-06': [
      IAL_MATHS_OLD + 'wma14-01-que-20210507.pdf',
      IAL_MATHS_OLD + 'WMA14_01_rms_20210604.pdf',
    ],
    '2021-01': [
      IAL_MATHS_OLD + 'WMA14_01_que_20210304.pdf',
      IAL_MATHS_OLD + 'wma14-01-msc-20210304.pdf',
    ],
    '2020-10': [
      IAL_MATHS_OLD + 'wma14-01-que-20201014.pdf',
      IAL_MATHS_OLD + 'WMA14_01_msc_20210113.pdf',
    ],
  },
  wme01: {
    '2025-10': [IAL_MATHS + 'wme01-01-que-20251014.pdf', IAL_MATHS + 'wme01-01-rms-20260122.pdf'],
    '2025-06': [IAL_MATHS + 'wme01-01-que-20250507.pdf', IAL_MATHS + 'wme01-01-rms-20250814.pdf'],
    '2025-01': [IAL_MATHS + 'wme01-01-que-20250111.pdf', IAL_MATHS + 'wme01-01-rms-20250306.pdf'],
    '2024-10': [IAL_MATHS + 'wme01-01-que-20241012.pdf', IAL_MATHS + 'wme01-01-rms-20250116.pdf'],
    '2024-06': [IAL_MATHS + 'wme01-01-que-20240508.pdf', IAL_MATHS + 'wme01-01-rms-20240815.pdf'],
    '2024-01': [IAL_MATHS + 'wme01-01-que-20240118.pdf', IAL_MATHS + 'wme01-01-rms-20240307.pdf'],
    '2023-10': [IAL_MATHS + 'wme01-01-que-20231017.pdf', IAL_MATHS + 'wme01-01-rms-20240118.pdf'],
    '2023-06': [IAL_MATHS + 'wme01-01-que-20230517.pdf', IAL_MATHS + 'wme01-01-rms-20230817.pdf'],
    '2023-01': [
      IAL_MATHS_OLD + 'wme01-01-que-20230118.pdf',
      IAL_MATHS_OLD + 'wme01-01-rms-20230302.pdf',
    ],
    '2022-10': [
      IAL_MATHS_OLD + 'wme01-01-que-20221018.pdf',
      IAL_MATHS_OLD + 'wme01-01-rms-20230112.pdf',
    ],
    '2022-06': [
      IAL_MATHS_OLD + 'wme01-01-que-20220511.pdf',
      IAL_MATHS_OLD + 'wme01-01-rms-20220818.pdf',
    ],
    '2022-01': [
      IAL_MATHS_OLD + 'WME01_01_que_20220111.pdf',
      IAL_MATHS_OLD + 'WME01_01_rms_20220303.pdf',
    ],
    '2021-10': [
      IAL_MATHS_OLD + 'wme01-01-que-20211014.pdf',
      IAL_MATHS_OLD + 'wme01-01-rms-20220113.pdf',
    ],
    '2021-06': [
      IAL_MATHS_OLD + 'WME01_01_que_20210430.pdf',
      IAL_MATHS_OLD + 'WME01_01_rms_20210604.pdf',
    ],
    '2021-01': [
      IAL_MATHS_OLD + 'WME01_01_que_20210304.pdf',
      IAL_MATHS_OLD + 'wme01-01-msc-20210304.pdf',
    ],
    '2020-10': [
      IAL_MATHS_OLD + 'wme01-01-que-20201017.pdf',
      IAL_MATHS_OLD + 'WME01_01_msc_20210113.pdf',
    ],
    '2020-01': [
      IAL_MATHS_OLD + 'WME01_01_que_20200305.pdf',
      IAL_MATHS_OLD + 'wme01-01-rms-20200305.pdf',
    ],
  },
  wme02: {
    '2025-10': [IAL_MATHS + 'wme02-01-que-20251024.pdf', IAL_MATHS + 'wme02-01-rms-20260122.pdf'],
    '2025-06': [IAL_MATHS + 'wme02-01-que-20250603.pdf', IAL_MATHS + 'wme02-01-rms-20250814.pdf'],
    '2025-01': [IAL_MATHS + 'wme02-01-que-20250118.pdf', IAL_MATHS + 'wme02-01-rms-20250306.pdf'],
    '2024-10': [IAL_MATHS + 'wme02-01-que-20241024.pdf', IAL_MATHS + 'wme02-01-rms-20250116.pdf'],
    '2024-06': [IAL_MATHS + 'wme02-01-que-20240601.pdf', IAL_MATHS + 'wme02-01-rms-20240815.pdf'],
    '2024-01': [IAL_MATHS + 'wme02-01-que-20240112.pdf', IAL_MATHS + 'wme02-01-rms-20240307.pdf'],
    '2023-10': [IAL_MATHS + 'wme02-01-que-20231027.pdf', IAL_MATHS + 'wme02-01-rms-20240118.pdf'],
    '2023-06': [IAL_MATHS + 'wme02-01-que-20230526.pdf', IAL_MATHS + 'wme02-01-rms-20230817.pdf'],
    '2023-01': [
      IAL_MATHS_OLD + 'wme02-01-que-20230120.pdf',
      IAL_MATHS_OLD + 'wme02-01-rms-20230302.pdf',
    ],
    '2022-10': [
      IAL_MATHS_OLD + 'wme02-01-que-20221028.pdf',
      IAL_MATHS_OLD + 'wme02-01-rms-20230112.pdf',
    ],
    '2022-06': [
      IAL_MATHS_OLD + 'wme02-01-que-20220517.pdf',
      IAL_MATHS_OLD + 'wme02-01-rms-20220818.pdf',
    ],
    '2022-01': [
      IAL_MATHS_OLD + 'WME02_01_que_20220122.pdf',
      IAL_MATHS_OLD + 'WME02_01_rms_20220303.pdf',
    ],
    '2021-10': [
      IAL_MATHS_OLD + 'WME02_01_que_20211019.pdf',
      IAL_MATHS_OLD + 'WME02_01_rms_20220113.pdf',
    ],
    '2021-06': [
      IAL_MATHS_OLD + 'WME02_01_que_20210422.pdf',
      IAL_MATHS_OLD + 'WME02_01_rms_20210604.pdf',
    ],
    '2021-01': [
      IAL_MATHS_OLD + 'WME02_01_que_20210304.pdf',
      IAL_MATHS_OLD + 'WME02_01_msc_20210304.pdf',
    ],
    '2020-10': [
      IAL_MATHS_OLD + 'WME02_01_que_20201021.pdf',
      IAL_MATHS_OLD + 'WME02_01_msc_20210113.pdf',
    ],
    '2020-01': [
      IAL_MATHS_OLD + 'WME02_01_que_20200305.pdf',
      IAL_MATHS_OLD + 'WME02_01_rms_20200305.pdf',
    ],
  },
  wme03: {
    '2025-06': [IAL_MATHS + 'wme03-01-que-20250613.pdf', IAL_MATHS + 'wme03-01-rms-20250814.pdf'],
    '2025-01': [IAL_MATHS + 'wme03-01-que-20250124.pdf', IAL_MATHS + 'wme03-01-rms-20250306.pdf'],
    '2024-06': [IAL_MATHS + 'wme03-01-que-20240613.pdf', IAL_MATHS + 'wme03-01-rms-20240815.pdf'],
    '2024-01': [IAL_MATHS + 'wme03-01-que-20240120.pdf', IAL_MATHS + 'wme03-01-rms-20240307.pdf'],
    '2023-06': [IAL_MATHS + 'wme03-01-que-20230607.pdf', IAL_MATHS + 'wme03-01-rms-20230817.pdf'],
    '2023-01': [
      IAL_MATHS_OLD + 'wme03-01-que-20230111.pdf',
      IAL_MATHS_OLD + 'wme03-01-rms-20230302.pdf',
    ],
    '2022-06': [
      IAL_MATHS_OLD + 'wme03-01-que-20220531.pdf',
      IAL_MATHS_OLD + 'wme03-01-rms-20220818.pdf',
    ],
    '2022-01': [
      IAL_MATHS_OLD + 'wme03-01-que-20220120.pdf',
      IAL_MATHS_OLD + 'WME03_01_rms_20220303.pdf',
    ],
    '2021-10': [
      IAL_MATHS_OLD + 'WME03_01_que_20211026.pdf',
      IAL_MATHS_OLD + 'WME03_01_rms_20220113.pdf',
    ],
    '2021-06': [
      IAL_MATHS_OLD + 'WME03_01_que_20210430.pdf',
      IAL_MATHS_OLD + 'WME03_01_rms_20210604.pdf',
    ],
    '2021-01': [
      IAL_MATHS_OLD + 'WME03_01_que_20210304.pdf',
      IAL_MATHS_OLD + 'WME03_01_msc_20210304.pdf',
    ],
    '2020-10': [
      IAL_MATHS_OLD + 'WME03_01_que_20201014.pdf',
      IAL_MATHS_OLD + 'wme03-01-msc-20210113.pdf',
    ],
    '2020-01': [
      IAL_MATHS_OLD + 'WME03_01_que_20200110.pdf',
      IAL_MATHS_OLD + 'WME03_01_rms_20200305.pdf',
    ],
  },
  wst01: {
    '2025-10': [IAL_MATHS + 'wst01-01-que-20251018.pdf', IAL_MATHS + 'wst01-01-rms-20260122.pdf'],
    '2025-06': [IAL_MATHS + 'wst01-01-que-20250521.pdf', IAL_MATHS + 'wst01-01-rms-20250814.pdf'],
    '2025-01': [IAL_MATHS + 'wst01-01-que-20250109.pdf', IAL_MATHS + 'wst01-01-rms-20250306.pdf'],
    '2024-10': [IAL_MATHS + 'wst01-01-que-20241018.pdf', IAL_MATHS + 'wst01-01-rms-20250116.pdf'],
    '2024-06': [IAL_MATHS + 'wst01-01-que-20240522.pdf', IAL_MATHS + 'wst01-01-rms-20240815.pdf'],
    '2024-01': [IAL_MATHS + 'wst01-01-que-20240111.pdf', IAL_MATHS + 'wst01-01-rms-20240307.pdf'],
    '2023-10': [IAL_MATHS + 'wst01-01-que-20231013.pdf', IAL_MATHS + 'wst01-01-rms-20240118.pdf'],
    '2023-06': [IAL_MATHS + 'wst01-01-que-20230512.pdf', IAL_MATHS + 'wst01-01-rms-20230817.pdf'],
    '2023-01': [
      IAL_MATHS_OLD + 'wst01-01-que-20230119.pdf',
      IAL_MATHS_OLD + 'wst01-01-rms-20230302.pdf',
    ],
    '2022-10': [
      IAL_MATHS_OLD + 'wst01-01-que-20221014.pdf',
      IAL_MATHS_OLD + 'wst01-01-rms-20230112.pdf',
    ],
    '2022-06': [
      IAL_MATHS_OLD + 'wst01-01-que-20220526.pdf',
      IAL_MATHS_OLD + 'wst01-01-rms-20220818.pdf',
    ],
    '2022-01': [
      IAL_MATHS_OLD + 'WST01_01_que_20220113.pdf',
      IAL_MATHS_OLD + 'WST01_01_rms_20220303.pdf',
    ],
    '2021-10': [
      IAL_MATHS_OLD + 'WST01_01_que_20211012.pdf',
      IAL_MATHS_OLD + 'wst01-01-rms-20220113.pdf',
    ],
    '2021-06': [
      IAL_MATHS_OLD + 'WST01_01_que_20210427.pdf',
      IAL_MATHS_OLD + 'WST01_01_rms_20210604.pdf',
    ],
    '2021-01': [
      IAL_MATHS_OLD + 'WST01_01_que_20210304.pdf',
      IAL_MATHS_OLD + 'WST01_01_msc_20210304.pdf',
    ],
    '2020-10': [
      IAL_MATHS_OLD + 'wst01-01-que-20201023.pdf',
      IAL_MATHS_OLD + 'wst01-01-msc-20210113.pdf',
    ],
  },
  wst02: {
    '2025-10': [IAL_MATHS + 'wst02-01-que-20251101.pdf', IAL_MATHS + 'wst02-01-rms-20260122.pdf'],
    '2025-06': [IAL_MATHS + 'wst02-01-que-20250607.pdf', IAL_MATHS + 'wst02-01-rms-20250814.pdf'],
    '2025-01': [IAL_MATHS + 'wst02-01-que-20250117.pdf', IAL_MATHS + 'wst02-01-rms-20250306.pdf'],
    '2024-10': [IAL_MATHS + 'wst02-01-que-20241101.pdf', IAL_MATHS + 'wst02-01-rms-20250116.pdf'],
    '2024-06': [IAL_MATHS + 'wst02-01-que-20240608.pdf', IAL_MATHS + 'wst02-01-rms-20240815.pdf'],
    '2024-01': [IAL_MATHS + 'wst02-01-que-20240113.pdf', IAL_MATHS + 'wst02-01-rms-20240307.pdf'],
    '2023-10': [IAL_MATHS + 'wst02-01-que-20231020.pdf', IAL_MATHS + 'wst02-01-rms-20240118.pdf'],
    '2023-06': [IAL_MATHS + 'wst02-01-que-20230524.pdf', IAL_MATHS + 'wst02-01-rms-20230817.pdf'],
    '2023-01': [
      IAL_MATHS_OLD + 'wst02-01-que-20230121.pdf',
      IAL_MATHS_OLD + 'wst02-01-rms-20230302.pdf',
    ],
    '2022-10': [
      IAL_MATHS_OLD + 'wst02-01-que-20221021.pdf',
      IAL_MATHS_OLD + 'wst02-01-rms-20230112.pdf',
    ],
    '2022-06': [
      IAL_MATHS_OLD + 'wst02-01-que-20220601.pdf',
      IAL_MATHS_OLD + 'wst02-01-rms-20220818.pdf',
    ],
    '2022-01': [
      IAL_MATHS_OLD + 'WST02_01_que_20220118.pdf',
      IAL_MATHS_OLD + 'wst02-01-rms-20220303.pdf',
    ],
    '2021-10': [
      IAL_MATHS_OLD + 'wst02-01-que-20211016.pdf',
      IAL_MATHS_OLD + 'wst02-01-rms-20220113.pdf',
    ],
    '2021-06': [
      IAL_MATHS_OLD + 'WST02_01_que_20210430.pdf',
      IAL_MATHS_OLD + 'wst02-01-rms-20210604.pdf',
    ],
    '2021-01': [
      IAL_MATHS_OLD + 'WST02_01_que_20210304.pdf',
      IAL_MATHS_OLD + 'WST02_01_msc_20210304.pdf',
    ],
    '2020-10': [
      IAL_MATHS_OLD + 'WST02_01_que_20201015.pdf',
      IAL_MATHS_OLD + 'WST02_01_msc_20210113.pdf',
    ],
  },
};
