import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';

import { findClip, lockPageScroll, measureSnappedContainerHeight, reservedBelow, snapCardListHeight, snapListHeight } from './ResultGrid';

/** SP 一覧の高さを画面の残りに合わせ、ちょうど n 件分にする。最大でも 10 件まで */
export const useFittedSpList = (itemCount: number, kind: 'card' | 'table' = 'card') => {
    const listRef = useRef<HTMLDivElement>(null);
    const [listHeight, setListHeight] = useState<number | undefined>(undefined);

    useEffect(() => {
        const list = listRef.current;
        if (!list) return undefined;
        return lockPageScroll(list);
    }, []);

    useLayoutEffect(() => {
        const list = listRef.current;
        if (!list) return undefined;

        const updateHeight = () => {
            const clip = findClip(list);
            const available = clip.getBoundingClientRect().bottom - list.getBoundingClientRect().top - reservedBelow(list, clip);
            let next = 48;
            if (kind === 'table') {
                const header = list.querySelector('thead');
                const bodyRow = list.querySelector('tbody tr');
                const headerHeight = header?.getBoundingClientRect().height || 36;
                const rowHeight = bodyRow?.getBoundingClientRect().height || 36;
                next = measureSnappedContainerHeight(list, available, 10, 'tbody tr')
                    ?? snapListHeight(available, headerHeight, rowHeight, 10);
            } else {
                const first = list.firstElementChild as HTMLElement | null;
                const gap = parseFloat(window.getComputedStyle(list).rowGap || window.getComputedStyle(list).gap) || 0;
                const itemHeight = first ? first.getBoundingClientRect().height : 48;
                next = measureSnappedContainerHeight(list, available, 10, ':scope > *')
                    ?? snapCardListHeight(available, itemHeight, gap, 10);
            }
            setListHeight((current) => (current != null && Math.abs(current - next) < 1 ? current : next));
        };

        updateHeight();
        const clip = findClip(list);
        const observer = new ResizeObserver(updateHeight);
        observer.observe(clip);
        observer.observe(list);
        if (list.parentElement) observer.observe(list.parentElement);
        window.addEventListener('resize', updateHeight);
        return () => {
            observer.disconnect();
            window.removeEventListener('resize', updateHeight);
        };
    }, [itemCount, kind]);

    return {
        listRef,
        listSx: {
            height: listHeight,
            overflow: 'auto',
        },
    };
};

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
    borderRadius: '5px',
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
