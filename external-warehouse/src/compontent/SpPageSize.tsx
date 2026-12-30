import React from 'react';

/**
 * SP 一覧の表示件数
 *
 * WF の受入依頼一覧では、ページ送りの下に「表示件数」と件数の選択を置く。
 */
export const SP_PAGE_SIZE_CHOICES = [10, 20, 50];

interface SpPageSizeProps {
    value: number;
    choices?: number[];
    onChange: (pageSize: number) => void;
}

const SpPageSize: React.FC<SpPageSizeProps> = ({ value, choices = SP_PAGE_SIZE_CHOICES, onChange }) => (
    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '8px' }}>
        <span style={{ color: '#424242', fontSize: '13px' }}>表示件数</span>
        <select
            value={value}
            onChange={(event) => onChange(Number(event.target.value))}
            style={{
                height: '32px',
                minWidth: '72px',
                padding: '0 8px',
                border: '1px solid #d0d0d0',
                borderRadius: '6px',
                backgroundColor: '#ffffff',
                color: '#212121',
                fontSize: '13px',
                fontFamily: 'inherit',
            }}
        >
            {choices.map((size) => (
                <option key={size} value={size}>
                    {`${size}件`}
                </option>
            ))}
        </select>
    </div>
);

export default SpPageSize;
