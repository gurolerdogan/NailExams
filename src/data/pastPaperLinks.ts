import type { ExamLevel } from '../types/models';
import { PAPER_PDFS } from './paperPdfs';

/**
 * Official exam-board past-papers page per subject, by exam level.
 * Keyed by Subject.name. GCSE and A-Level share names (e.g. "AQA Physics"), so the level is required.
 * URLs checked against the boards' sites on 2026-11-28; Pearson's filter changed to "Exam materials"
 * (the old "Past papers and mark schemes" one shows an empty page) on 2026-12-19.
 */
const PAST_PAPER_LINKS: Record<ExamLevel, Record<string, string>> = {
  GCSE: {
    'AQA Maths':
      'https://www.aqa.org.uk/subjects/mathematics/gcse/mathematics-8300/assessment-resources',
    'AQA English Language':
      'https://www.aqa.org.uk/subjects/english/gcse/english-8700/assessment-resources',
    'AQA English Literature':
      'https://www.aqa.org.uk/subjects/english/gcse/english-8702/assessment-resources',
    'AQA Biology': 'https://www.aqa.org.uk/subjects/biology/gcse/biology-8461/assessment-resources',
    'AQA Chemistry':
      'https://www.aqa.org.uk/subjects/chemistry/gcse/chemistry-8462/assessment-resources',
    'AQA Physics': 'https://www.aqa.org.uk/subjects/physics/gcse/physics-8463/assessment-resources',
    'AQA Combined Science':
      'https://www.aqa.org.uk/subjects/science/gcse/science-8464/assessment-resources',
    'AQA Computer Science':
      'https://www.aqa.org.uk/subjects/computer-science/gcse/computer-science-8525/assessment-resources',
    'AQA History': 'https://www.aqa.org.uk/subjects/history/gcse/history-8145/assessment-resources',
    'AQA Geography':
      'https://www.aqa.org.uk/subjects/geography/gcse/geography-8035/assessment-resources',
    'AQA French': 'https://www.aqa.org.uk/subjects/french/gcse/french-8652/assessment-resources',
    'AQA Spanish': 'https://www.aqa.org.uk/subjects/spanish/gcse/spanish-8692/assessment-resources',
    'AQA German': 'https://www.aqa.org.uk/subjects/german/gcse/german-8662/assessment-resources',
    'AQA Business':
      'https://www.aqa.org.uk/subjects/business/gcse/business-8132/assessment-resources',
    'AQA Psychology':
      'https://www.aqa.org.uk/subjects/psychology/gcse/psychology-8182/assessment-resources',
    'AQA Sociology':
      'https://www.aqa.org.uk/subjects/sociology/gcse/sociology-8192/assessment-resources',
    'AQA Religious Studies':
      'https://www.aqa.org.uk/subjects/religious-studies/gcse/religious-studies-8062/assessment-resources',
    'AQA Drama': 'https://www.aqa.org.uk/subjects/drama/gcse/drama-8261/assessment-resources',
    'AQA Art and Design':
      'https://www.aqa.org.uk/subjects/art-and-design/gcse/art-and-design-8201/assessment-resources',
    'AQA Music': 'https://www.aqa.org.uk/subjects/music/gcse/music-8271/assessment-resources',
    'AQA Physical Education':
      'https://www.aqa.org.uk/subjects/physical-education/gcse/physical-education-8582/assessment-resources',
    'AQA Media Studies':
      'https://www.aqa.org.uk/subjects/media-studies/gcse/media-studies-8572/assessment-resources',
    'AQA Food Preparation and Nutrition':
      'https://www.aqa.org.uk/subjects/food-preparation-and-nutrition/gcse/food-preparation-and-nutrition-8585/assessment-resources',
    'AQA Design and Technology':
      'https://www.aqa.org.uk/subjects/design-and-technology/gcse/design-and-technology-8552/assessment-resources',
    'AQA Statistics':
      'https://www.aqa.org.uk/subjects/mathematics/gcse/mathematics-8382/assessment-resources',
    'Edexcel Math':
      'https://qualifications.pearson.com/en/qualifications/edexcel-gcses/mathematics-2015.coursematerials.html#filterQuery=category:Pearson-UK:Category%2FExam-materials',
    'Edexcel English Language':
      'https://qualifications.pearson.com/en/qualifications/edexcel-gcses/english-language-2015.coursematerials.html#filterQuery=category:Pearson-UK:Category%2FExam-materials',
    'Edexcel English Literature':
      'https://qualifications.pearson.com/en/qualifications/edexcel-gcses/english-literature-2015.coursematerials.html#filterQuery=category:Pearson-UK:Category%2FExam-materials',
    'Edexcel Biology':
      'https://qualifications.pearson.com/en/qualifications/edexcel-gcses/sciences-2016.coursematerials.html#filterQuery=category:Pearson-UK:Category%2FExam-materials',
    'Edexcel Chemistry':
      'https://qualifications.pearson.com/en/qualifications/edexcel-gcses/sciences-2016.coursematerials.html#filterQuery=category:Pearson-UK:Category%2FExam-materials',
    'Edexcel Physics':
      'https://qualifications.pearson.com/en/qualifications/edexcel-gcses/sciences-2016.coursematerials.html#filterQuery=category:Pearson-UK:Category%2FExam-materials',
    'Edexcel Combined Science':
      'https://qualifications.pearson.com/en/qualifications/edexcel-gcses/sciences-2016.coursematerials.html#filterQuery=category:Pearson-UK:Category%2FExam-materials',
    'Edexcel Computer Science':
      'https://qualifications.pearson.com/en/qualifications/edexcel-gcses/computer-science-2020.coursematerials.html#filterQuery=category:Pearson-UK:Category%2FExam-materials',
    'Edexcel History':
      'https://qualifications.pearson.com/en/qualifications/edexcel-gcses/history-2016.coursematerials.html#filterQuery=category:Pearson-UK:Category%2FExam-materials',
    'Edexcel Geography':
      'https://qualifications.pearson.com/en/qualifications/edexcel-gcses/geography-b-2016.coursematerials.html#filterQuery=category:Pearson-UK:Category%2FExam-materials',
    'Edexcel French':
      'https://qualifications.pearson.com/en/qualifications/edexcel-gcses/french-2024.coursematerials.html#filterQuery=category:Pearson-UK:Category%2FExam-materials',
    'Edexcel Spanish':
      'https://qualifications.pearson.com/en/qualifications/edexcel-gcses/spanish-2024.coursematerials.html#filterQuery=category:Pearson-UK:Category%2FExam-materials',
    'Edexcel German':
      'https://qualifications.pearson.com/en/qualifications/edexcel-gcses/german-2024.coursematerials.html#filterQuery=category:Pearson-UK:Category%2FExam-materials',
    'Edexcel Business':
      'https://qualifications.pearson.com/en/qualifications/edexcel-gcses/business-2017.coursematerials.html#filterQuery=category:Pearson-UK:Category%2FExam-materials',
    'Edexcel Psychology':
      'https://qualifications.pearson.com/en/qualifications/edexcel-gcses/psychology-2017.coursematerials.html#filterQuery=category:Pearson-UK:Category%2FExam-materials',
    'Edexcel Religious Studies':
      'https://qualifications.pearson.com/en/qualifications/edexcel-gcses/religious-studies-b-2016.coursematerials.html#filterQuery=category:Pearson-UK:Category%2FExam-materials',
    'Edexcel Drama':
      'https://qualifications.pearson.com/en/qualifications/edexcel-gcses/drama-2016.coursematerials.html#filterQuery=category:Pearson-UK:Category%2FExam-materials',
    'Edexcel Music':
      'https://qualifications.pearson.com/en/qualifications/edexcel-gcses/music-2016.coursematerials.html#filterQuery=category:Pearson-UK:Category%2FExam-materials',
    'Edexcel Physical Education':
      'https://qualifications.pearson.com/en/qualifications/edexcel-gcses/physical-education-2016.coursematerials.html#filterQuery=category:Pearson-UK:Category%2FExam-materials',
    'Edexcel Statistics':
      'https://qualifications.pearson.com/en/qualifications/edexcel-gcses/statistics-2017.coursematerials.html#filterQuery=category:Pearson-UK:Category%2FExam-materials',
    'Edexcel Design and Technology':
      'https://qualifications.pearson.com/en/qualifications/edexcel-gcses/design-and-technology-9-1-from-2017.coursematerials.html#filterQuery=category:Pearson-UK:Category%2FExam-materials',
    'OCR Maths':
      'https://www.ocr.org.uk/qualifications/gcse/mathematics-j560-from-2015/assessment/',
    'OCR English Language':
      'https://www.ocr.org.uk/qualifications/gcse/english-language-j351-from-2015/assessment/',
    'OCR English Literature':
      'https://www.ocr.org.uk/qualifications/gcse/english-literature-j352-from-2015/assessment/',
    'OCR Biology':
      'https://www.ocr.org.uk/qualifications/gcse/gateway-science-suite-biology-a-j247-from-2016/assessment/',
    'OCR Chemistry':
      'https://www.ocr.org.uk/qualifications/gcse/gateway-science-suite-chemistry-a-j248-from-2016/assessment/',
    'OCR Physics':
      'https://www.ocr.org.uk/qualifications/gcse/gateway-science-suite-physics-a-j249-from-2016/assessment/',
    'OCR Combined Science':
      'https://www.ocr.org.uk/qualifications/gcse/gateway-science-suite-combined-science-a-j250-from-2016/assessment/',
    'OCR Computer Science':
      'https://www.ocr.org.uk/qualifications/gcse/computer-science-j277-from-2020/assessment/',
    'OCR History':
      'https://www.ocr.org.uk/qualifications/gcse/history-b-schools-history-project-j411-from-2016/assessment/',
    'OCR Geography':
      'https://www.ocr.org.uk/qualifications/gcse/geography-b-geography-for-enquiring-minds-j384-from-2016/assessment/',
    'OCR Religious Studies':
      'https://www.ocr.org.uk/qualifications/gcse/religious-studies-j625-j125-from-2016/assessment/',
  },
  A_LEVEL: {
    'AQA Maths':
      'https://www.aqa.org.uk/subjects/mathematics/a-level/mathematics-7357/assessment-resources',
    'AQA Further Maths':
      'https://www.aqa.org.uk/subjects/mathematics/a-level/mathematics-7367/assessment-resources',
    'AQA Physics':
      'https://www.aqa.org.uk/subjects/physics/a-level/physics-7408/assessment-resources',
    'AQA Chemistry':
      'https://www.aqa.org.uk/subjects/chemistry/a-level/chemistry-7405/assessment-resources',
    'AQA Biology':
      'https://www.aqa.org.uk/subjects/biology/a-level/biology-7402/assessment-resources',
    'AQA Computer Science':
      'https://www.aqa.org.uk/subjects/computer-science/a-level/computer-science-7517/assessment-resources',
    'AQA Economics':
      'https://www.aqa.org.uk/subjects/economics/a-level/economics-7136/assessment-resources',
    'AQA English Language':
      'https://www.aqa.org.uk/subjects/english/a-level/english-7702/assessment-resources',
    'AQA English Literature':
      'https://www.aqa.org.uk/subjects/english/a-level/english-7712/assessment-resources',
    'AQA History':
      'https://www.aqa.org.uk/subjects/history/a-level/history-7042/assessment-resources',
    'AQA Geography':
      'https://www.aqa.org.uk/subjects/geography/a-level/geography-7037/assessment-resources',
    'AQA Psychology':
      'https://www.aqa.org.uk/subjects/psychology/a-level/psychology-7182/assessment-resources',
    'AQA Sociology':
      'https://www.aqa.org.uk/subjects/sociology/a-level/sociology-7192/assessment-resources',
    'AQA Business':
      'https://www.aqa.org.uk/subjects/business/a-level/business-7132/assessment-resources',
    'AQA French': 'https://www.aqa.org.uk/subjects/french/a-level/french-7652/assessment-resources',
    'AQA Spanish':
      'https://www.aqa.org.uk/subjects/spanish/a-level/spanish-7692/assessment-resources',
    'AQA German': 'https://www.aqa.org.uk/subjects/german/a-level/german-7662/assessment-resources',
    'AQA Politics':
      'https://www.aqa.org.uk/subjects/politics/a-level/politics-7152/assessment-resources',
    'AQA Religious Studies':
      'https://www.aqa.org.uk/subjects/religious-studies/a-level/religious-studies-7062/assessment-resources',
    'AQA Art and Design':
      'https://www.aqa.org.uk/subjects/art-and-design/a-level/art-and-design-7202/assessment-resources',
    'AQA Music': 'https://www.aqa.org.uk/subjects/music/a-level/music-7272/assessment-resources',
    'AQA Physical Education':
      'https://www.aqa.org.uk/subjects/physical-education/a-level/physical-education-7582/assessment-resources',
    'AQA Drama and Theatre':
      'https://www.aqa.org.uk/subjects/drama/a-level/drama-7262/assessment-resources',
    'AQA Design and Technology':
      'https://www.aqa.org.uk/subjects/design-and-technology/a-level/design-and-technology-7552/assessment-resources',
    'AQA Law': 'https://www.aqa.org.uk/subjects/law/a-level/law-7162/assessment-resources',
    'Edexcel Maths':
      'https://qualifications.pearson.com/en/qualifications/edexcel-a-levels/mathematics-2017.coursematerials.html#filterQuery=category:Pearson-UK:Category%2FExam-materials',
    'Edexcel Further Maths':
      'https://qualifications.pearson.com/en/qualifications/edexcel-a-levels/mathematics-2017.coursematerials.html#filterQuery=category:Pearson-UK:Category%2FExam-materials',
    'Edexcel Physics':
      'https://qualifications.pearson.com/en/qualifications/edexcel-a-levels/physics-2015.coursematerials.html#filterQuery=category:Pearson-UK:Category%2FExam-materials',
    'Edexcel Chemistry':
      'https://qualifications.pearson.com/en/qualifications/edexcel-a-levels/chemistry-2015.coursematerials.html#filterQuery=category:Pearson-UK:Category%2FExam-materials',
    'Edexcel Biology':
      'https://qualifications.pearson.com/en/qualifications/edexcel-a-levels/biology-b-2015.coursematerials.html#filterQuery=category:Pearson-UK:Category%2FExam-materials',
    'Edexcel Economics':
      'https://qualifications.pearson.com/en/qualifications/edexcel-a-levels/economics-a-2015.coursematerials.html#filterQuery=category:Pearson-UK:Category%2FExam-materials',
    'Edexcel English Language':
      'https://qualifications.pearson.com/en/qualifications/edexcel-a-levels/english-language-2015.coursematerials.html#filterQuery=category:Pearson-UK:Category%2FExam-materials',
    'Edexcel English Literature':
      'https://qualifications.pearson.com/en/qualifications/edexcel-a-levels/english-literature-2015.coursematerials.html#filterQuery=category:Pearson-UK:Category%2FExam-materials',
    'Edexcel History':
      'https://qualifications.pearson.com/en/qualifications/edexcel-a-levels/history-2015.coursematerials.html#filterQuery=category:Pearson-UK:Category%2FExam-materials',
    'Edexcel Geography':
      'https://qualifications.pearson.com/en/qualifications/edexcel-a-levels/geography-2016.coursematerials.html#filterQuery=category:Pearson-UK:Category%2FExam-materials',
    'Edexcel Psychology':
      'https://qualifications.pearson.com/en/qualifications/edexcel-a-levels/psychology-2015.coursematerials.html#filterQuery=category:Pearson-UK:Category%2FExam-materials',
    'Edexcel Business':
      'https://qualifications.pearson.com/en/qualifications/edexcel-a-levels/business-2015.coursematerials.html#filterQuery=category:Pearson-UK:Category%2FExam-materials',
    'Edexcel French':
      'https://qualifications.pearson.com/en/qualifications/edexcel-a-levels/french-2016.coursematerials.html#filterQuery=category:Pearson-UK:Category%2FExam-materials',
    'Edexcel Spanish':
      'https://qualifications.pearson.com/en/qualifications/edexcel-a-levels/spanish-2016.coursematerials.html#filterQuery=category:Pearson-UK:Category%2FExam-materials',
    'Edexcel German':
      'https://qualifications.pearson.com/en/qualifications/edexcel-a-levels/german-2016.coursematerials.html#filterQuery=category:Pearson-UK:Category%2FExam-materials',
    'Edexcel Politics':
      'https://qualifications.pearson.com/en/qualifications/edexcel-a-levels/politics-2017.coursematerials.html#filterQuery=category:Pearson-UK:Category%2FExam-materials',
    'Edexcel Religious Studies':
      'https://qualifications.pearson.com/en/qualifications/edexcel-a-levels/religious-studies-2016.coursematerials.html#filterQuery=category:Pearson-UK:Category%2FExam-materials',
    'Edexcel Art and Design':
      'https://qualifications.pearson.com/en/qualifications/edexcel-a-levels/art-and-design-2015.coursematerials.html#filterQuery=category:Pearson-UK:Category%2FExam-materials',
    'Edexcel Music':
      'https://qualifications.pearson.com/en/qualifications/edexcel-a-levels/music-2016.coursematerials.html#filterQuery=category:Pearson-UK:Category%2FExam-materials',
    'Edexcel Physical Education':
      'https://qualifications.pearson.com/en/qualifications/edexcel-a-levels/physical-education-2016.coursematerials.html#filterQuery=category:Pearson-UK:Category%2FExam-materials',
    'Edexcel Drama and Theatre':
      'https://qualifications.pearson.com/en/qualifications/edexcel-a-levels/drama-and-theatre-2016.coursematerials.html#filterQuery=category:Pearson-UK:Category%2FExam-materials',
    'Edexcel Design and Technology':
      'https://qualifications.pearson.com/en/qualifications/edexcel-a-levels/design-technology-product-design-2017.coursematerials.html#filterQuery=category:Pearson-UK:Category%2FExam-materials',
    'OCR Maths':
      'https://www.ocr.org.uk/qualifications/as-and-a-level/mathematics-a-h230-h240-from-2017/assessment/',
    'OCR Further Maths':
      'https://www.ocr.org.uk/qualifications/as-and-a-level/further-mathematics-a-h235-h245-from-2017/assessment/',
    'OCR Physics':
      'https://www.ocr.org.uk/qualifications/as-and-a-level/physics-a-h156-h556-from-2015/assessment/',
    'OCR Chemistry':
      'https://www.ocr.org.uk/qualifications/as-and-a-level/chemistry-a-h032-h432-from-2015/assessment/',
    'OCR Biology':
      'https://www.ocr.org.uk/qualifications/as-and-a-level/biology-a-h020-h420-from-2015/assessment/',
    'OCR Computer Science':
      'https://www.ocr.org.uk/qualifications/as-and-a-level/computer-science-h046-h446-from-2015/assessment/',
    'OCR Economics':
      'https://www.ocr.org.uk/qualifications/as-and-a-level/economics-h060-h460-from-2019/assessment/',
    'OCR English Language':
      'https://www.ocr.org.uk/qualifications/as-and-a-level/english-language-h070-h470-from-2015/assessment/',
    'OCR English Literature':
      'https://www.ocr.org.uk/qualifications/as-and-a-level/english-literature-h072-h472-from-2015/assessment/',
    'OCR History':
      'https://www.ocr.org.uk/qualifications/as-and-a-level/history-a-h105-h505-from-2015/assessment/',
    'OCR Geography':
      'https://www.ocr.org.uk/qualifications/as-and-a-level/geography-h081-h481-from-2016/assessment/',
    'OCR Psychology':
      'https://www.ocr.org.uk/qualifications/as-and-a-level/psychology-h167-h567-from-2015/assessment/',
    'OCR Sociology':
      'https://www.ocr.org.uk/qualifications/as-and-a-level/sociology-h180-h580-from-2015/assessment/',
    'OCR Business':
      'https://www.ocr.org.uk/qualifications/as-and-a-level/business-h031-h431-from-2015/assessment/',
    'OCR Religious Studies':
      'https://www.ocr.org.uk/qualifications/as-and-a-level/religious-studies-h173-h573-from-2016/assessment/',
    'OCR Law':
      'https://www.ocr.org.uk/qualifications/as-and-a-level/law-h018-h418-from-2020/assessment/',
    Math: 'https://www.aqa.org.uk/find-past-papers-and-mark-schemes?qualificationCode=7357&subject=Mathematics&year=&component=',
    'Further Math':
      'https://www.aqa.org.uk/find-past-papers-and-mark-schemes?qualificationCode=7367&subject=Further+Mathematics&year=&component=',
    Physics:
      'https://www.aqa.org.uk/find-past-papers-and-mark-schemes?qualificationCode=7408&subject=Physics&year=&component=',
    Chemistry:
      'https://www.aqa.org.uk/find-past-papers-and-mark-schemes?qualificationCode=7405&subject=Chemistry&year=&component=',
    Biology:
      'https://www.aqa.org.uk/find-past-papers-and-mark-schemes?qualificationCode=7402&subject=Biology&year=&component=',
    'Computer Science':
      'https://www.aqa.org.uk/find-past-papers-and-mark-schemes?qualificationCode=7517&subject=Computer+Science&year=&component=',
    Economics:
      'https://www.aqa.org.uk/find-past-papers-and-mark-schemes?qualificationCode=7136&subject=Economics&year=&component=',
    // Pearson Edexcel International (IAL): qualification pages, past-papers filter
    'Edexcel International Maths':
      'https://qualifications.pearson.com/en/qualifications/edexcel-international-advanced-levels/mathematics-2018.coursematerials.html#filterQuery=category:Pearson-UK:Category%2FExam-materials',
    'Edexcel International Further Maths':
      'https://qualifications.pearson.com/en/qualifications/edexcel-international-advanced-levels/mathematics-2018.coursematerials.html#filterQuery=category:Pearson-UK:Category%2FExam-materials',
    'Edexcel International Physics':
      'https://qualifications.pearson.com/en/qualifications/edexcel-international-advanced-levels/physics-2018.coursematerials.html#filterQuery=category:Pearson-UK:Category%2FExam-materials',
    'Edexcel International Chemistry':
      'https://qualifications.pearson.com/en/qualifications/edexcel-international-advanced-levels/chemistry-2018.coursematerials.html#filterQuery=category:Pearson-UK:Category%2FExam-materials',
    'Edexcel International Biology':
      'https://qualifications.pearson.com/en/qualifications/edexcel-international-advanced-levels/biology-2018.coursematerials.html#filterQuery=category:Pearson-UK:Category%2FExam-materials',
    'Edexcel International Economics':
      'https://qualifications.pearson.com/en/qualifications/edexcel-international-advanced-levels/economics-2018.coursematerials.html#filterQuery=category:Pearson-UK:Category%2FExam-materials',
    'Edexcel International Business':
      'https://qualifications.pearson.com/en/qualifications/edexcel-international-advanced-levels/business-2018.coursematerials.html#filterQuery=category:Pearson-UK:Category%2FExam-materials',
    'Edexcel International Accounting':
      'https://qualifications.pearson.com/en/qualifications/edexcel-international-advanced-levels/accounting-2015.coursematerials.html#filterQuery=category:Pearson-UK:Category%2FExam-materials',
    'Edexcel International Psychology':
      'https://qualifications.pearson.com/en/qualifications/edexcel-international-advanced-levels/psychology-2015.coursematerials.html#filterQuery=category:Pearson-UK:Category%2FExam-materials',
    // First exams June 2027: until then Pearson only has sample papers. Switch to Exam-materials after.
    'Edexcel International Computer Science':
      'https://qualifications.pearson.com/en/qualifications/edexcel-international-advanced-levels/computer-science-2026.coursematerials.html#filterQuery=category:Pearson-UK:Category%2FSpecification-and-sample-assessments',
  },
};

export function getPastPaperLink(examLevel: ExamLevel, subjectName: string): string | undefined {
  return PAST_PAPER_LINKS[examLevel]?.[subjectName];
}

/** One past paper as Pearson publishes it: question paper and mark scheme PDFs. */
export type PaperPdfs = { qp: string; ms: string };

const PEARSON_DAM = 'https://qualifications.pearson.com/content/dam/pdf/';

/**
 * The exact question paper and mark scheme for one paper in one series, when we have them
 * (see data/paperPdfs.ts). Paper ids are unique across subjects, so the subject isn't needed.
 */
export function getPaperPdfs(paperId: string | undefined, series: string | undefined) {
  if (!paperId || !series) return undefined;
  const files = PAPER_PDFS[paperId]?.[series];
  return files ? { qp: PEARSON_DAM + files[0], ms: PEARSON_DAM + files[1] } : undefined;
}

/** Series we hold PDFs for, newest first; undefined when the paper has no PDF list. */
export function paperPdfSeries(paperId: string): string[] | undefined {
  const byS = PAPER_PDFS[paperId];
  return byS ? Object.keys(byS).sort().reverse() : undefined;
}
