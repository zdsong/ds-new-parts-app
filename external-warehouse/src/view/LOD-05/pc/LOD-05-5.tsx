import React, { useEffect, useState } from 'react';

import { SimpleForm, useNotify } from 'react-admin';
import { useLocation, useNavigate } from 'react-router-dom';

import CustomCard from '../../../compontent/CustomCard';
import PageContainer from '../../../compontent/PageContainer';
import FormInput from '../../../compontent/FormInput';
import useApiRequest from '../../../adapters/apiUtil';
import { buttonSx, formSx } from '../../../styles/commonSX';
import { fromApiPallet, printPalletLabels, toApiDetail } from '../../../utils/palletData';
import type { ApiPallet, OptionItem, PalletDetailItem, PalletFormData } from '../../../utils/palletData';

/**
 * パレット番号詳細／編集画面（LOD-05-5 / PC）
 *
 * 画面イメージ：WF LOD_パレット番号管理 のパレット番号詳細/編集。
 * 同じファイルで参照モードと編集モードを切り替える。
 */

const EMPTY_PALLET: PalletFormData = {
    palletNo: '',
    category: '',
    storageLocation: '',
    locationNo: '',
    remark: '',
    memo2: '',
    sysMemo: '',
    firstOfSeasonFlg: '0',
    assigneeBy: '',
    assigneeName: '',
};

const LOD_05_5: React.FC = () => {
    const notify = useNotify();
    const navigate = useNavigate();
    const location = useLocation();
    const { request } = useApiRequest();
    const state = (location.state || {}) as { palletNo?: string; mode?: 'edit' };
    const palletNo = state.palletNo || '';

    const [editing, setEditing] = useState(state.mode === 'edit');
    const [pallet, setPallet] = useState<PalletFormData>(EMPTY_PALLET);
    const [details, setDetails] = useState<PalletDetailItem[]>([]);
    const [version, setVersion] = useState<number | null>(null);
    const [formVersion, setFormVersion] = useState(0);
    const [warehouseOptions, setWarehouseOptions] = useState<OptionItem[]>([]);
    const [classificationOptions, setClassificationOptions] = useState<OptionItem[]>([]);

    const first = details[0];

    useEffect(() => {
        const load = async () => {
            const [warehouse, classification] = await Promise.all([
                request('get', 'api/common/wh/options', {}, {}, false, false),
                request('post', 'api/common/options', { cmdOptionName: 'bss_classification' }, {}, false, false),
            ]);
            setWarehouseOptions(warehouse?.data || []);
            setClassificationOptions(classification?.data || []);
            if (!palletNo) {
                notify('notify.pallet.number_not_specified_from_list', { type: 'warning' });
                return;
            }
            const result = await request('get', `api/pallet/${palletNo}`, {}, {}, true, false);
            const apiPallet: ApiPallet | null = result?.data || null;
            if (!apiPallet) {
                return;
            }
            const converted = fromApiPallet(apiPallet);
            setPallet(converted.form);
            setDetails(converted.details);
            setVersion(converted.row.version);
            setFormVersion((value) => value + 1);
        };
        void load();
    }, [palletNo, request]);

    /** パレット番号表を出力する */
    const handlePrint = () => {
        printPalletLabels([
            {
                palletNo: pallet.palletNo,
                category: pallet.category,
                storageLocation: pallet.storageLocation,
                details,
            },
        ]);
    };

    /** 編集内容を更新する */
    const handleUpdate = async (values: any) => {
        if (version === null) {
            notify('notify.pallet.not_loaded_cannot_update', { type: 'error' });
            return;
        }
        const result = await request(
            'put',
            'api/pallet',
            {
                palletNo,
                version,
                classification: pallet.category,
                whCd: values?.storageLocation?.key || values?.storageLocation || pallet.storageLocation,
                locCd: pallet.locationNo || '',
                assigneeBy: pallet.assigneeBy || null,
                details: details.map((detail) =>
                    toApiDetail({
                        ...detail,
                        quantity: Number(values?.quantity ?? detail.quantity),
                        memo1: values?.remark ?? detail.memo1,
                        memo2: values?.memo2 ?? detail.memo2,
                        sysMemo: values?.sysMemo ?? detail.sysMemo,
                    })
                ),
            },
            {},
            true,
            false
        );
        if (result?.code === 200) {
            notify('notify.pallet.updated', { type: 'success' });
            setEditing(false);
            return;
        }
        if (!result?.message && !result?.msg) {
            notify('notify.pallet.update_failed', { type: 'error' });
        }
    };

    const formData = {
        palletNo: pallet.palletNo,
        itemCode: first?.itemCode || '',
        itemName: first?.itemName || '',
        category: pallet.category,
        lotNo: '',
        quantity: first?.quantity ?? '',
        storageLocation: pallet.storageLocation,
        assigneeName: pallet.assigneeName,
        firstOfSeasonFlg: pallet.firstOfSeasonFlg === '1' ? 'あり' : 'なし',
        sysMemo: pallet.sysMemo,
        remark: pallet.remark,
        memo2: pallet.memo2,
    };

    return (
        <PageContainer title={editing ? 'パレット番号編集' : 'パレット番号詳細'} titleUnderline bottomSpace>
            <CustomCard plain sx={{ width: '100%' }} titleVariant={'body1'} title="パレット情報" border={false}>
                <SimpleForm
                    key={formVersion}
                    id="lod-05-5-form"
                    sx={formSx.formContainer}
                    toolbar={false}
                    defaultValues={formData}
                    onSubmit={handleUpdate}
                >
                    <div style={formSx.form2}>
                        <FormInput type={'text'} source="palletNo" label="パレット番号" readOnly />
                        <FormInput type={'text'} source="itemCode" label="品目CD" readOnly />
                        <FormInput type={'text'} source="itemName" label="品目名" readOnly />
                        <FormInput type={'filter-select'} source="category" label="品目区分" choices={classificationOptions} readOnly />
                        <FormInput type={'text'} source="lotNo" label="ロット番号" readOnly />
                        <FormInput type={'text'} source="quantity" label="数量" readOnly={!editing} />
                        <FormInput type={'filter-select'} source="storageLocation" label="保管先倉庫" choices={warehouseOptions} readOnly={!editing} />
                        <FormInput type={'text'} source="assigneeName" label="担当者" readOnly />
                        <FormInput type={'text'} source="firstOfSeasonFlg" label="初物フラグ" readOnly />
                        <FormInput type={'text'} source="sysMemo" label="システム備考" readOnly={!editing} />
                        <FormInput type={'text'} source="remark" label="備考1" readOnly={!editing} />
                        <FormInput type={'text'} source="memo2" label="備考2" readOnly={!editing} />
                    </div>
                </SimpleForm>
            </CustomCard>
            <div style={buttonSx.formActionBar}>
                <button style={buttonSx.backButton} type="button" onClick={() => navigate('/LOD-05-1')}>
                    戻る
                </button>
                <div style={{ display: 'flex', gap: '1rem' }}>
                    <button style={buttonSx.button} type="button" onClick={handlePrint}>
                        パレット番号表出力
                    </button>
                    {editing ? (
                        <button style={buttonSx.button} type="submit" form="lod-05-5-form">
                            更新
                        </button>
                    ) : (
                        <button style={buttonSx.button} type="button" onClick={() => setEditing(true)}>
                            編集
                        </button>
                    )}
                </div>
            </div>
        </PageContainer>
    );
};

export default LOD_05_5;
