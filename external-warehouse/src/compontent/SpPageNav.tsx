import React from 'react';

/**
 * SP 一覧のページ送り
 *
 * WF の受入依頼一覧では「前へ」「1 / 12ページ」「次へ」を横に並べる。
 */
interface SpPageNavProps {
    page: number;
    totalPage: number;
    onChange: (page: number) => void;
}

const buttonBase: React.CSSProperties = {
    minWidth: '72px',
    height: '36px',
    padding: '0 14px',
    borderRadius: '8px',
    fontSize: '14px',
    fontWeight: 600,
    fontFamily: 'inherit',
    cursor: 'pointer',
};

const SpPageNav: React.FC<SpPageNavProps> = ({ page, totalPage, onChange }) => {
    const safeTotal = Math.max(1, totalPage);
    const current = Math.min(Math.max(page, 1), safeTotal);
    const prevDisabled = current <= 1;
    const nextDisabled = current >= safeTotal;

    return (
        <div
            style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                width: '100%',
                marginTop: '8px',
            }}
        >
            <button
                type="button"
                disabled={prevDisabled}
                onClick={() => onChange(current - 1)}
                style={{
                    ...buttonBase,
                    border: 'none',
                    backgroundColor: '#ececec',
                    color: prevDisabled ? '#b0b0b0' : '#757575',
                    cursor: prevDisabled ? 'default' : 'pointer',
                }}
            >
                前へ
            </button>
            <span style={{ color: '#424242', fontSize: '14px' }}>{`${current} / ${safeTotal}ページ`}</span>
            <button
                type="button"
                disabled={nextDisabled}
                onClick={() => onChange(current + 1)}
                style={{
                    ...buttonBase,
                    border: '1px solid var(--mui-page-header-color)',
                    backgroundColor: '#ffffff',
                    color: nextDisabled ? '#b0b0b0' : 'var(--mui-page-header-color)',
                    cursor: nextDisabled ? 'default' : 'pointer',
                }}
            >
                次へ
            </button>
        </div>
    );
};

export default SpPageNav;
