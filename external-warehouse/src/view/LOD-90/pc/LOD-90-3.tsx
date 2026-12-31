import React, { useEffect, useState } from 'react';

import { SimpleForm, required } from 'react-admin';
import { useNavigate } from 'react-router-dom';

import PageContainer from '../../../compontent/PageContainer';
import FormInput from '../../../compontent/FormInput';
import useApiRequest from '../../../adapters/apiUtil';
import { buttonSx, formSx, outlineButtonStyle } from '../../../styles/commonSX';

/**
 * ロケ番登録画面（LOD-90-3）
 *
 * 画面イメージ：WF LOD_マスタ管理 のロケ番登録。
 * ロケーション番号は既存データの 5 段で入力し、占有率は画面表示のみとする。
 */

/** 登録フォームの内容 */
interface LocationForm {
    whCd: string;
    locPart1: string;
    locPart2: string;
    locPart3: string;
    locPart4: string;
    locPart5: string;
    occupancy: string;
    memo: string;
}

/** コンボボックスの選択肢 */
interface OptionItem {
    key: string;
    value: string;
}

/** 占有率の選択肢。保存対象外のため画面表示にだけ使う */
const OCCUPANCY_CHOICES: OptionItem[] = [
    { key: '1', value: '対象' },
    { key: '0', value: '対象外' },
];

/** ロケーション番号の入力段 */
const LOC_PART_SOURCES = ['locPart1', 'locPart2', 'locPart3', 'locPart4', 'locPart5'] as const;

/** 初期値 */
const INITIAL_FORM: LocationForm = {
    whCd: '',
    locPart1: '',
    locPart2: '',
    locPart3: '',
    locPart4: '',
    locPart5: '',
    occupancy: '1',
    memo: '',
};

/**
 * 選択値を文字列に正規化する
 * （選択コンポーネントは選択肢オブジェクトを返す場合があるため）
 */
const normalizeChoiceValue = (value: any): string => {
    const normalized = value && typeof value === 'object' ? value.key : value;
    return normalized === undefined || normalized === null ? '' : String(normalized);
};

/** 5 段の入力を既存のロケ番形式へつなぐ */
const joinLocationCode = (values: any): string =>
    LOC_PART_SOURCES.map((source) => String(values?.[source] || '').trim()).join('-');

const LOD_90_3: React.FC = () => {
    const navigate = useNavigate();
    const { request } = useApiRequest();

    // フォーム再描画用の世代番号
    const [formVersion, setFormVersion] = useState<number>(0);
    // 倉庫コンボボックス
    const [warehouseChoices, setWarehouseChoices] = useState<OptionItem[]>([]);

    /** 倉庫コンボボックスを取得する */
    useEffect(() => {
        const fetchWarehouses = async () => {
            try {
                const response = await request('get', 'api/common/wh/options', {}, {}, false, false);
                setWarehouseChoices(response?.data || []);
            } catch (error) {
                setWarehouseChoices([]);
            }
        };
        fetchWarehouses();
    }, []);

    /** 登録処理 */
    const handleSubmit = async (values: any) => {
        try {
            const response = await request('post', 'api/master/location', {
                whCd: normalizeChoiceValue(values?.whCd),
                locCd: joinLocationCode(values),
                memo: values?.memo || '',
            });
            if (response?.code >= 200 && response?.code < 300) {
                navigate('/LOD-90-2');
            }
        } catch (error) {
            // エラー通知は API 呼び出し側で表示する
        }
    };

    /** 入力内容をクリアする */
    const handleClear = () => {
        setFormVersion((version) => version + 1);
    };

    /** 一覧画面へ戻る */
    const handleBack = () => {
        navigate('/LOD-90-2');
    };

    return (
        <PageContainer title={'ロケ番登録'} titleUnderline bottomSpace>
            <SimpleForm
                key={formVersion}
                id="lod-90-3-form"
                sx={formSx.formContainer}
                onSubmit={handleSubmit}
                toolbar={false}
                defaultValues={INITIAL_FORM}
            >
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', width: '100%' }}>
                    <div style={{ width: '420px', maxWidth: '100%' }}>
                        <FormInput
                            type={'filter-select'}
                            source="whCd"
                            label="倉庫"
                            choices={warehouseChoices}
                            placeholder="選択してください"
                            validate={[required()]}
                            required
                        />
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                        <div style={{ width: '280px', maxWidth: '100%' }}>
                            <FormInput
                                type={'text'}
                                source="locPart1"
                                label="ロケーション番号"
                                placeholder="入力してください"
                                validate={[required()]}
                                required
                            />
                        </div>
                        {LOC_PART_SOURCES.slice(1).map((source) => (
                            <React.Fragment key={source}>
                                <span>ー</span>
                                <div style={{ width: '100px' }}>
                                    <FormInput
                                        type={'text'}
                                        source={source}
                                        label={false}
                                        placeholder="入力してください"
                                        validate={[required()]}
                                    />
                                </div>
                            </React.Fragment>
                        ))}
                    </div>
                    <FormInput
                        type={'radio'}
                        source="occupancy"
                        label="占有率"
                        choices={OCCUPANCY_CHOICES}
                    />
                    <FormInput
                        type={'text'}
                        source="memo"
                        label="備考"
                        multiline
                        inputHeight={80}
                        placeholder="入力してください"
                    />
                </div>
            </SimpleForm>

            {/* 操作ボタン（左：戻る・クリア／右：登録） */}
            <div style={buttonSx.formActionBar}>
                <div style={{ display: 'flex', gap: '1rem' }}>
                    <button style={buttonSx.backButton} type="button" onClick={handleBack}>
                        戻る
                    </button>
                    <button style={outlineButtonStyle} type="button" onClick={handleClear}>
                        クリア
                    </button>
                </div>
                <button style={buttonSx.button} type="submit" form="lod-90-3-form">
                    登録
                </button>
            </div>
        </PageContainer>
    );
};

export default LOD_90_3;
