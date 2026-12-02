import React from 'react';
import axios from 'axios';

interface AlloyEvaluatorProps {
    height: string;
    specId: string | null;
    state: number;
    evaluatorOutput: string;
    setEvaluatorOutput: (evaluatorOutput: string) => void;
    apiPrefix?: string;
}

async function getAlloyEval(specId: string, expr: string, state: number, apiPrefix: string = '/alloy') {
    let url = `${apiPrefix}/alloy/eval?specId=${specId}&expr=${encodeURIComponent(expr)}&state=${state}`;
    try {
        const response = await axios.get(url);
        return response.data;
    } catch (error) {
        throw error;
    }
}

const AlloyEvaluator: React.FC<AlloyEvaluatorProps> = ({
    height,
    specId,
    state,
    evaluatorOutput,
    setEvaluatorOutput,
    apiPrefix = '/alloy',
}) => {
    const handleEvaluate = (expr: string) => {
        if (!expr || !specId) return;
        getAlloyEval(specId, expr, state, apiPrefix).then((res) => {
            if (res.result) {
                setEvaluatorOutput(expr + '<br>&nbsp;&nbsp;' + res.result + '<br>' + evaluatorOutput);
            } else if (res.error) {
                setEvaluatorOutput(
                    expr + '<br>&nbsp;&nbsp;<span style="color: red;">' + res.error + '</span><br>' + evaluatorOutput
                );
            }
        });
    };

    const handleClear = () => {
        setEvaluatorOutput('');
    };

    return (
        <>
            <input
                id='alloyExprForm'
                type='text'
                className='fmp-input alloy-eval-expression-input'
                placeholder='Type an Alloy expression and press Enter'
                aria-label='Alloy expression'
                onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                        handleEvaluate(e.currentTarget.value);
                    }
                }}
            />
            <div style={{ position: 'relative' }}>
                <button className='alloy-eval-close-icon' onClick={handleClear}>
                    &times;
                </button>
                <pre
                    className='plain-output-box'
                    contentEditable={false}
                    style={{
                        borderRadius: '8px',
                        height: height,
                        whiteSpace: 'pre-wrap',
                        marginBottom: '5px',
                    }}
                    dangerouslySetInnerHTML={{ __html: evaluatorOutput }}
                />
                <div
                    style={{
                        marginBottom: '5px',
                        fontSize: '0.85em',
                        color: 'var(--secondary-text-color)',
                        fontStyle: 'italic',
                        textAlign: 'center',
                    }}
                >
                    Based on the last loaded instance.
                </div>
            </div>
        </>
    );
};

export default AlloyEvaluator;
