import type { CourseYear } from "@/hooks/useCourseYears";

/**
 * The heart of the home page: public/home/heart.svg, a front view of a human heart set down in exactly
 * 20,000 dots, the way anatomy plates are stippled. It is our own drawing: the shape was modelled and
 * shaded in code, then the dots were placed by its light and shadow, so no licence is owed on it.
 * Counted from the tip upwards, the dots stand for the questions of each year.
 */
export const HEART = { src: "/home/heart.svg", width: 1280, height: 2000, dots: 20_000 };

/** How high the dots reach, for every 500 of them, from the tip (2000) to the great vessels (0). */
const LEVELS = [
  1992, 1862, 1803, 1752, 1700, 1642, 1581, 1519, 1463, 1412, 1361, 1307, 1258, 1204, 1147, 1097,
  1056, 1020, 980, 943, 907, 869, 837, 805, 769, 738, 707, 674, 640, 602, 557, 514, 468, 421, 382,
  344, 299, 251, 200, 133, 8,
];
/** The right edge of the drawing, for every 50 units from the top. */
const EDGE = [
  910, 971, 971, 971, 1025, 1060, 1079, 1161, 1163, 1162, 1162, 1159, 1235, 1255, 1263, 1264, 1268,
  1271, 1271, 1268, 1248, 1260, 1264, 1268, 1271, 1270, 1269, 1259, 1255, 1251, 1243, 1238, 1231,
  1226, 1217, 1201, 1187, 1178, 1171, 1159, 1140,
];

const between = (table: number[], at: number) => {
  const i = Math.min(table.length - 2, Math.max(0, Math.floor(at)));
  return table[i]! + (table[i + 1]! - table[i]!) * Math.min(1, Math.max(0, at - i));
};
/** The height at which the nth dot stands. */
export const levelOf = (n: number) => between(LEVELS, n / 500);
export const edgeAt = (y: number) => between(EDGE, y / 50);

/** Keeps labels at least `gap` apart, each as near to its own height as the others allow. */
export function spread(wanted: number[], gap: number, max = HEART.height): number[] {
  // From the lowest up: `wanted` falls as the years go by.
  const out: number[] = [];
  wanted.forEach((y, i) => out.push(Math.min(y, i ? out[i - 1]! - gap : max)));
  for (let i = out.length - 1, least = 0; i >= 0; i--, least += gap) {
    out[i] = Math.max(out[i]!, least);
  }
  return out;
}

export type Share = { id: number; name: string; from: number; to: number };

/** The years that have questions, each with its own dots: the first year at the tip, then upwards. */
export function sharesOf(years: CourseYear[], nameOf: (y: CourseYear) => string): Share[] {
  let from = 0;
  const out: Share[] = [];
  for (const y of years) {
    if (!y.open || !y.questions) continue;
    const to = Math.min(HEART.dots, from + y.questions);
    if (to > from) out.push({ id: y.year, name: nameOf(y), from, to });
    from = to;
  }
  return out;
}

export type Dots = { x: Float32Array; y: Float32Array; r: Float32Array };
let dots: Promise<Dots> | undefined;

/** The dots themselves, read from the picture the page already shows, lowest first. */
export function loadDots(): Promise<Dots> {
  dots ??= fetch(HEART.src)
    .then((res) => (res.ok ? res.text() : Promise.reject(new Error("heart.svg"))))
    .then((svg) => {
      const all: [number, number, number][] = [];
      for (const [, width, d] of svg.matchAll(/stroke-width="([\d.]+)" d="([^"]+)"/g)) {
        let x = 0;
        let y = 0;
        for (const [, dx, dy] of d!.matchAll(/[Mm](-?\d+) ?(-?\d+)/g)) {
          x += Number(dx);
          y += Number(dy);
          all.push([x, y, Number(width) / 2]);
        }
      }
      all.sort((a, b) => b[1] - a[1]);
      return {
        x: Float32Array.from(all, (p) => p[0]),
        y: Float32Array.from(all, (p) => p[1]),
        r: Float32Array.from(all, (p) => p[2]),
      };
    });
  dots.catch(() => (dots = undefined));
  return dots;
}

/** The left anterior descending artery and its branches, in the units of the drawing. */
export const LAD = {
  shape:
    "M896 943L873 975L862 1002L850 1034L844 1069L834 1102L822 1131L816 1167L813 1198L818 1234L832 1271L846 1300L863 1329L875 1355L883 1381L894 1414L902 1447L918 1482L925 1514L941 1552L949 1586L959 1619L968 1657L977 1695L992 1729L1005 1759L1019 1789L1038 1820L1053 1845L1063 1871L1074 1900L1084 1933L1095 1965L1107 1961L1097 1929L1087 1896L1076 1866L1067 1839L1051 1812L1034 1782L1021 1753L1008 1721L994 1690L987 1653L977 1614L969 1581L960 1546L946 1508L939 1475L924 1439L917 1407L907 1374L898 1346L886 1317L870 1288L858 1260L846 1227L842 1198L846 1171L851 1140L864 1113L875 1077L882 1043L894 1012L895 982L902 945ZM839 1153L871 1160L894 1167L917 1176L937 1191L954 1219L969 1253L983 1291L1002 1324L1019 1358L1036 1394L1052 1428L1072 1462L1077 1459L1058 1425L1043 1390L1028 1354L1011 1320L994 1286L980 1249L966 1213L948 1182L925 1162L900 1150L877 1142L845 1132ZM866 1325L888 1342L917 1355L937 1370L956 1394L976 1423L991 1455L1012 1484L1026 1514L1038 1547L1055 1577L1067 1612L1082 1648L1088 1645L1074 1610L1063 1574L1046 1543L1036 1510L1022 1478L1002 1449L989 1416L968 1385L949 1358L926 1340L898 1326L880 1309ZM914 1494L933 1515L954 1534L976 1558L996 1584L1014 1608L1028 1632L1041 1657L1053 1681L1069 1701L1081 1718L1090 1735L1103 1750L1107 1746L1095 1732L1087 1715L1075 1696L1060 1676L1050 1653L1037 1627L1024 1602L1005 1577L986 1549L965 1524L944 1504L928 1483Z",
  axis: "M899 944L878 1007L860 1073L837 1136L828 1198L845 1265L875 1323L895 1378L913 1443L935 1511L959 1584L978 1655L1000 1725L1026 1786L1060 1842L1081 1898L1101 1963 M842 1142L897 1158L942 1186L974 1251L1007 1322L1039 1392L1074 1461 M873 1317L922 1348L962 1389L997 1452L1031 1512L1059 1576L1085 1646 M921 1489L959 1529L1000 1580L1033 1630L1056 1678L1084 1717L1105 1748",
};
