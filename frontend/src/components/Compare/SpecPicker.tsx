import React, { useEffect, useRef, useState } from 'react';
import { useAtomValue } from 'jotai';
import { VscArrowUp, VscHistory, VscLink } from 'react-icons/vsc';
import { languageAtom } from '@/atoms';
import { getHistoryByPage } from '@/api/playgroundApi';
import { fmpConfig } from '@/ToolMaps';
import type { HistoryItemDTO } from '@/components/HistoryDrawer/types';
import Button from '@/components/ui/Button';
import { firstLine, loadSpecByPermalink, parseSpecLink, relativeTime, type PickedSpec } from './specSources';
import './compare.css';

interface SpecPickerProps {
    onPick: (spec: PickedSpec) => void;
}

const RECENT_COUNT = 5;
const MAX_FILE_SIZE_MB = 1;

/** Load menu of the Compare view: a pasted link or permalink, an uploaded file, or a recent saved spec. */
const SpecPicker: React.FC<SpecPickerProps> = ({ onPick }) => {
    const language = useAtomValue(languageAtom);
    const [items, setItems] = useState<HistoryItemDTO[] | null>(null);
    const [listError, setListError] = useState(false);
    const [busy, setBusy] = useState<string | null>(null); // key of the entry being loaded
    const [pickError, setPickError] = useState('');
    const [link, setLink] = useState('');
    const fileInputRef = useRef<HTMLInputElement>(null);

    // The most recent saved specs of this tool (saved comparisons, "…Diff", are left out).
    useEffect(() => {
        let cancelled = false;
        getHistoryByPage(1, language.short)
            .then((res) => {
                if (cancelled) return;
                const list: HistoryItemDTO[] = res?.history ?? [];
                setItems(list.filter((item) => !item.check.endsWith('Diff')).slice(0, RECENT_COUNT));
            })
            .catch(() => !cancelled && setListError(true));
        return () => {
            cancelled = true;
        };
    }, [language.short]);

    const pick = async (key: string, load: () => Promise<PickedSpec>) => {
        setBusy(key);
        setPickError('');
        try {
            onPick(await load());
        } catch (error) {
            setPickError(error instanceof Error ? error.message : 'Could not load this specification.');
        } finally {
            setBusy(null);
        }
    };

    const pickLink = () => {
        const parsed = parseSpecLink(link, language.short);
        if (!parsed) {
            setPickError('This does not look like a playground link or permalink.');
            return;
        }
        pick('link', async () => {
            const { code, historyId } = await loadSpecByPermalink(parsed.check, parsed.permalink);
            return { code, label: parsed.permalink, detail: 'from a link', historyId };
        });
    };

    const pickFile = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file) return;
        if (file.size > MAX_FILE_SIZE_MB * 1024 * 1024) {
            setPickError(`The file is too large (max. ${MAX_FILE_SIZE_MB} MB).`);
            return;
        }
        pick('file', async () => ({ code: await file.text(), label: file.name, detail: 'uploaded', historyId: null }));
    };

    const pickHistoryItem = (item: HistoryItemDTO) =>
        pick(`h${item.id}`, async () => {
            const { code, historyId } = await loadSpecByPermalink(item.check, item.permalink);
            return {
                code,
                label: item.title || firstLine(code),
                detail: relativeTime(item.time_iso, item.time),
                historyId,
            };
        });

    const extension = Object.values(fmpConfig.tools).find((t) => t.shortName === language.short)?.extension;

    return (
        <div className='fmp-spec-picker'>
            <div className='fmp-spec-picker__link'>
                <VscLink aria-hidden='true' />
                <input
                    type='text'
                    className='fmp-input'
                    placeholder='Paste a link or permalink'
                    aria-label='Paste a playground link or permalink'
                    value={link}
                    onChange={(e) => setLink(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && pickLink()}
                />
                <Button variant='light' onClick={pickLink} disabled={!link.trim() || busy !== null}>
                    {busy === 'link' ? 'Loading…' : 'Load'}
                </Button>
            </div>
            <button
                type='button'
                className='fmp-spec-row'
                disabled={busy !== null}
                onClick={() => fileInputRef.current?.click()}
            >
                <VscArrowUp aria-hidden='true' />
                <span className='fmp-spec-row__text'>
                    <span className='fmp-spec-row__label'>Upload a file</span>
                    {extension && <span className='fmp-spec-row__detail'>.{extension}</span>}
                </span>
            </button>
            <input
                ref={fileInputRef}
                type='file'
                accept={extension ? `.${extension}` : undefined}
                style={{ display: 'none' }}
                onChange={pickFile}
            />

            {pickError && (
                <p role='alert' className='fmp-status fmp-status--error fmp-spec-picker__error'>
                    {pickError}
                </p>
            )}

            <div className='fmp-spec-picker__section'>Recent</div>
            {items === null && !listError && <p className='fmp-spec-picker__note'>Loading…</p>}
            {listError && <p className='fmp-spec-picker__note'>Could not load your saved specs.</p>}
            {items !== null && items.length === 0 && (
                <p className='fmp-spec-picker__note'>Nothing saved yet. Specs are saved when you run them.</p>
            )}
            {items?.map((item) => (
                <button
                    key={item.id}
                    type='button'
                    className='fmp-spec-row'
                    disabled={busy !== null}
                    onClick={() => pickHistoryItem(item)}
                >
                    <VscHistory aria-hidden='true' />
                    <span className='fmp-spec-row__text'>
                        <span className='fmp-spec-row__label'>{item.title || item.code || '(empty)'}</span>
                        <span className='fmp-spec-row__detail'>
                            {busy === `h${item.id}` ? 'Loading…' : relativeTime(item.time_iso, item.time)}
                        </span>
                    </span>
                </button>
            ))}
        </div>
    );
};

export default SpecPicker;
