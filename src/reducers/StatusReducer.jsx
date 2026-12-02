export const initialState = {
  status:false
};

const StatusReducer = (state = initialState, action) => {
  switch (action.type) {
    case "SHOW_DEV":
      return { ...state, status: true };

    case "SHOW_PROD":
      return { ...state, status: false };

    default:
      return state;
  }
};
export default StatusReducer;
