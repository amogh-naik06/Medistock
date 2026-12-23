import api from '../services/api';

export async function downloadReportCsv(path, params = {}, filename = 'report.csv') {
  const response = await api.get(path, {
    params: { ...params, format: 'csv' },
    responseType: 'blob',
  });

  const blob = new Blob([response.data], { type: 'text/csv;charset=utf-8;' });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}
