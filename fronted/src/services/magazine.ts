import axios from "./axios";



export const getMagazines = async ({
    limit = 10,
}) => {
    return axios.get(`magazine/user?limit=${limit}`);
};


=> {
    return axios.get(`magazine/user/${id}`);
};
