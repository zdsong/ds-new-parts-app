import React, { useEffect, useState } from 'react';

import { SimpleForm, required } from 'react-admin';
import {
    Dialog,
    DialogActions,
    DialogContent,
    DialogContentText,
    DialogTitle,
} from '@mui/material';
import { useLocation, useNavigate } from 'react-router-dom';

import FormTicket from '../../../compontent/FormTicket';
import PageContainer from '../../../compontent/PageContainer';
import FormInput from '../../../compontent/FormInput';
import useApiRequest from '../../../adapters/apiUtil';
import { buttonSx, formSx, outlineButtonStyle } from '../../../styles/commonSX';

/**
 * ロケ番詳細／編集画面（LOD-90-4）
 *
 * 画面イメージ：WF LOD_マスタ管理 のロケ番詳細とロケ番編集。
 * 同じファイルで参照モードと編集モードを切り替える。
 * ロケーション番号は既存データの 5 段で入力し、占有率は画面表示のみとする。
 */

/** 詳細／編集フォームの内容 */
interface LocationForm {
    whCd: string;
    whNm: string;
    locCd: string;
    locPart1: string;
    locPart2: string;
    locPart3: string;
    locPart4: string;
    locPart5: string;
    occupancy: string;
    memo: string;
    registeredAt: string;
    updatedAt: string;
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

/** 詳細表示のラベル幅を入力欄に揃える */
const ticketSx = {
    gap: '1rem',
    marginTop: '5px',
    alignItems: 'center',
    label: { width: '150px', paddingTop: '5px', marginBottom: 0, flexShrink: 0 },
    input: { marginBottom: 0 },
};

/** 初期値 */
const INITIAL_FORM: LocationForm = {
    whCd: '',
    whNm: '',
    locCd: '',
    locPart1: '',
    locPart2: '',
    locPart3: '',
    locPart4: '',
    locPart5: '',
    occupancy: '1',
    memo: '',
    registeredAt: '',
    updatedAt: '',
};

/**
 * 選択値を文字列に正規化する
 * （選択コンポーネントは選択肢オブジェクトを返す場合があるため）
 */
const normalizeChoiceValue = (value: any): string => {
    const normalized = value && typeof value === 'object' ? value.key : value;
    return normalized === undefined || normalized === null ? '' : String(normalized);
};

/** 既存のロケ番を 5 段へ分ける */
const splitLocationCode = (locCd: string): string[] => {
    const parts = (locCd || '').split('-');
    if (parts.length <= 5) {
        return [...parts, '', '', '', '', ''].slice(0, 5);
    }
    return [...parts.slice(0, 4), parts.slice(4).join('-')];
};

/** 5 段の入力を既存のロケ番形式へつなぐ */
const joinLocationCode = (values: any): string =>
    LOC_PART_SOURCES.map((source) => String(values?.[source] || '').trim()).join('-');

/** 日時を WF の「yyyy/MM/dd HH:mm」表示へ揃える */
const formatDateTimeText = (value?: string): string => {
    if (!value) {
        return '';
    }
    const normalized = String(value).replace(/-/g, '/');
    const matched = normalized.match(/^(\d{4}\/\d{2}\/\d{2} \d{2}:\d{2})/);
    return matched ? matched[1] : normalized;
};

/** API の詳細を画面フォームへ載せる */
const toLocationForm = (data: any): LocationForm => {
    const locCd = data?.locCd || '';
    const parts = splitLocationCode(locCd);
    return {
        whCd: data?.whCd || '',
        whNm: data?.whNm || '',
        locCd,
        locPart1: parts[0],
        locPart2: parts[1],
        locPart3: parts[2],
        locPart4: parts[3],
        locPart5: parts[4],
        occupancy: '1',
        memo: data?.memo || '',
        registeredAt: formatDateTimeText(data?.createTime),
        updatedAt: formatDateTimeText(data?.updateTime),
    };
};

const LOD_90_4: React.FC = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { request } = useApiRequest();

    // 一覧画面から受け取ったロケーションマスタIDと初期モード
    const locationState = (location.state || {}) as { id?: string; mode?: 'edit' };
    const locationId: string | undefined = locationState.id;

    // 参照モードと編集モード
    const [editing, setEditing] = useState<boolean>(locationState.mode === 'edit');
    // フォーム内容と再描画用の世代番号
    const [formData, setFormData] = useState<LocationForm>(INITIAL_FORM);
    const [initialData, setInitialData] = useState<LocationForm>(INITIAL_FORM);
    const [formVersion, setFormVersion] = useState<number>(0);
    // 楽観的排他制御用のバージョン
    const [version, setVersion] = useState<number>(0);
    // 倉庫コンボボックス
    const [warehouseChoices, setWarehouseChoices] = useState<OptionItem[]>([]);
    // 削除確認ダイアログ
    const [deleteDialogOpen, setDeleteDialogOpen] = useState<boolean>(false);

    const pageTitle = editing ? 'ロケ番編集' : 'ロケ番詳細';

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

    /** ロケーションマスタの詳細を取得する */
    useEffect(() => {
        if (!locationId) {
            navigate('/LOD-90-2');
            return;
        }
        const fetchInfo = async () => {
            try {
                const response = await request('get', `api/master/location/info/${locationId}`);
                if (response?.data) {
                    const loaded = toLocationForm(response.data);
                    setFormData(loaded);
                    setInitialData(loaded);
                    setVersion(response.data.version || 0);
                    setFormVersion((current) => current + 1);
                }
            } catch (error) {
                // エラー通知は API 呼び出し側で表示する
            }
        };
        fetchInfo();
    }, [locationId]);

    /** 更新処理 */
    const handleSubmit = async (values: any) => {
        if (!locationId) return;
        try {
            const response = await request('put', 'api/master/location', {
                id: locationId,
                version,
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

    /** 削除処理 */
    const handleConfirmDelete = async () => {
        if (!locationId) return;
        try {
            const response = await request('post', 'api/master/location/delete', {
                id: locationId,
                version,
            });
            setDeleteDialogOpen(false);
            if (response?.code >= 200 && response?.code < 300) {
                navigate('/LOD-90-2');
            }
        } catch (error) {
            setDeleteDialogOpen(false);
        }
    };

    /** 編集モードへ進む */
    const handleEdit = () => {
        setFormData({ ...initialData });
        setFormVersion((current) => current + 1);
        setEditing(true);
    };

    /** 詳細画面へ戻す */
    const handleBackToDetail = () => {
        setFormData({ ...initialData });
        setFormVersion((current) => current + 1);
        setEditing(false);
    };

    /** 一覧画面へ戻る */
    const handleBackToList = () => {
        navigate('/LOD-90-2');
    };

    const deleteDialog = (
        <Dialog open={deleteDialogOpen} onClose={() => setDeleteDialogOpen(false)}>
            <DialogTitle>削除の確認</DialogTitle>
            <DialogContent>
                <DialogContentText>
                    {`ロケ番「${formData.locCd || ''}」を削除しますか？`}
                </DialogContentText>
            </DialogContent>
            <DialogActions>
                <button type="button" style={outlineButtonStyle} onClick={() => setDeleteDialogOpen(false)}>
                    キャンセル
                </button>
                <button type="button" style={buttonSx.button} onClick={handleConfirmDelete}>
                        確定
                    </button>
            </DialogActions>
        </Dialog>
    );

    if (!editing) {
        return (
            <PageContainer title={pageTitle} titleUnderline bottomSpace>
                {deleteDialog}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', width: '100%' }}>
                    <FormTicket structure="left-right" label="倉庫" value={formData.whNm || '-'} sx={ticketSx} />
                    <FormTicket structure="left-right" label="ロケーション番号" value={formData.locCd || '-'} sx={ticketSx} />
                    <FormTicket structure="left-right" label="占有率" value="対象" sx={ticketSx} />
                    <FormTicket structure="left-right" label="備考" value={formData.memo || '-'} sx={ticketSx} />
                </div>
                {/* 登録日時・更新日時は WF の詳細画面と同じく右寄せで出す */}
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.5rem', marginTop: '1rem' }}>
                    <div style={{ width: '360px' }}>
                        <FormTicket structure="left-right" label="登録日時" value={formData.registeredAt || '-'} sx={ticketSx} />
                    </div>
                    <div style={{ width: '360px' }}>
                        <FormTicket structure="left-right" label="更新日時" value={formData.updatedAt || '-'} sx={ticketSx} />
                    </div>
                </div>
                <div style={buttonSx.formActionBar}>
                    <button style={buttonSx.backButton} type="button" onClick={handleBackToList}>
                        戻る
                    </button>
                    <div style={{ display: 'flex', gap: '1rem' }}>
                        <button style={buttonSx.button} type="button" onClick={() => setDeleteDialogOpen(true)}>
                            削除
                        </button>
                        <button style={buttonSx.button} type="button" onClick={handleEdit}>
                            編集
                        </button>
                    </div>
                </div>
            </PageContainer>
        );
    }

    return (
        <PageContainer title={pageTitle} titleUnderline bottomSpace>
            {deleteDialog}
            <SimpleForm
                key={formVersion}
                id="lod-90-4-form"
                sx={formSx.formContainer}
                onSubmit={handleSubmit}
                toolbar={false}
                defaultValues={formData}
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

            {/* 操作ボタン（左：戻る／右：更新） */}
            <div style={buttonSx.formActionBar}>
                <button style={buttonSx.backButton} type="button" onClick={handleBackToDetail}>
                    戻る
                </button>
                <button style={buttonSx.button} type="submit" form="lod-90-4-form">
                    更新
                </button>
            </div>
        </PageContainer>
    );
};

export default LOD_90_4;
