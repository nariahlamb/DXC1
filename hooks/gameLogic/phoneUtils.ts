import { GameState } from '../../types';

export const ensurePhoneStateBase = (state: GameState) => {
    if (!state.手机) return state;
    const phone = state.手机;
    if (!phone.待发送) phone.待发送 = [];
    return state;
};
