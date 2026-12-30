import React from 'react';
import { useNavigate } from 'react-router-dom';

import CustomCard from '../../../compontent/CustomCard';
import PageContainer from '../../../compontent/PageContainer';
import { sectionTitleStyle } from '../../../styles/commonSX';

/**
 * マスタ一覧画面（LOD-90-1）
 *
 * 画面イメージ：WF LOD_マスタ管理 のマスタ一覧。
 * 管理できるマスタを選び、ロケーションマスタの一覧へ進む。
 */

const MASTER_CARDS = [{ title: 'ロケーションマスタ', path: '/LOD-90-2' }];

const LOD_90_1: React.FC = () => {
    const navigate = useNavigate();

    return (
        <PageContainer title={'マスタ一覧'} titleUnderline bottomSpace>
            <div style={sectionTitleStyle}>マスタ一覧</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '1rem' }}>
                {MASTER_CARDS.map((card) => (
                    <CustomCard
                        key={card.title}
                        border
                        cardProps={{
                            onClick: () => navigate(card.path),
                            sx: { cursor: 'pointer', minHeight: '96px' },
                        }}
                    >
                        <div style={{ fontSize: '15px', fontWeight: 700 }}>{card.title}</div>
                    </CustomCard>
                ))}
            </div>
        </PageContainer>
    );
};

export default LOD_90_1;
