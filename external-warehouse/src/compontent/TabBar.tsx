import React from 'react';

/**
 * 画面上部のタブバー
 *
 * 幅は画面いっぱいにし、タブ数で等分する。
 * 選択中の項目だけ文字を青くし、その区画の下に青い下線を引く。
 * 未選択は枠も背景も付けない。
 */

export interface TabBarItem {
    /** 選択判定に使う値 */
    key: string;
    /** 表示文言 */
    label: string;
}

interface TabBarProps {
    items: readonly TabBarItem[];
    /** いま選択中の key */
    value: string;
    /** タブを選んだとき */
    onChange: (key: string) => void;
}

const barStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'stretch',
    width: '100vw',
    // 親の左右余白を打ち消し、画面幅いっぱいに広げる
    marginLeft: 'calc(50% - 50vw)',
    marginRight: 'calc(50% - 50vw)',
    marginTop: '2px',
    marginBottom: '14px',
    boxSizing: 'border-box',
};

const tabStyle = (selected: boolean): React.CSSProperties => ({
    flex: '1 1 0',
    background: 'transparent',
    border: 'none',
    borderBottom: selected ? '3px solid var(--mui-page-header-color)' : '3px solid transparent',
    borderRadius: 0,
    padding: '8px 4px 6px',
    margin: 0,
    color: selected ? 'var(--mui-page-header-color)' : '#4a4a4a',
    fontSize: '15px',
    fontWeight: selected ? 600 : 400,
    lineHeight: 1.4,
    textAlign: 'center',
    whiteSpace: 'nowrap',
    cursor: 'pointer',
});

const TabBar: React.FC<TabBarProps> = ({ items, value, onChange }) => (
    <div role="tablist" style={barStyle}>
        {items.map((item) => {
            const selected = item.key === value;
            return (
                <button
                    key={item.key}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    style={tabStyle(selected)}
                    onClick={() => onChange(item.key)}
                >
                    {item.label}
                </button>
            );
        })}
    </div>
);

export default TabBar;
