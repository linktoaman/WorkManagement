import { useId } from 'react';

export default function DataTable({ caption, columns, rows, rowKey, emptyMessage = 'No records.' }) {
  const captionId = useId();

  return (
    <div className="table-scroll surface" role="region" aria-labelledby={captionId} tabIndex={0}>
      <table>
        <caption id={captionId}>{caption}</caption>
        <thead>
          <tr>
            {columns.map(({ key, heading }) => <th key={key} scope="col">{heading}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={rowKey(row)}>
              {columns.map(({ key, render }) => (
                <td key={key}>{render ? render(row) : row[key]}</td>
              ))}
            </tr>
          ))}
          {rows.length === 0 && <tr><td colSpan={columns.length}>{emptyMessage}</td></tr>}
        </tbody>
      </table>
    </div>
  );
}
