import * as XLSX from 'xlsx';

const todayStamp = () => new Date().toISOString().slice(0, 10);

export const exportToExcel = ({ rows, columns, sheetName, fileName }) => {
  const data = rows.map((row) => {
    const item = {};
    columns.forEach((col) => {
      item[col.header] = col.value(row);
    });
    return item;
  });

  const worksheet = XLSX.utils.json_to_sheet(data, { header: columns.map((col) => col.header) });
  worksheet['!cols'] = columns.map((col) => ({ wch: col.width || 20 }));

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);
  XLSX.writeFile(workbook, `${fileName}-${todayStamp()}.xlsx`);
};
