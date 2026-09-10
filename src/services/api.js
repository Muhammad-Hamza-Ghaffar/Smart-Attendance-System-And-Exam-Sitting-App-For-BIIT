// src/services/api.js

export const BASE_URL = "http://10.0.2.2:8080";

export const fetchApi = async (endpoint, options = {}) => {
    try {
        const url = `${BASE_URL}${endpoint}`;
        const isFormData = options.body instanceof FormData;
        const defaultHeaders = {
            "Accept": "application/json"
        };
        if (!isFormData) {
            defaultHeaders["Content-Type"] = "application/json";
        }

        const response = await fetch(url, {
            ...options,
            headers: {
                ...defaultHeaders,
                ...options.headers
            }
        });

        const text = await response.text();
        let data;
        try {
            data = JSON.parse(text);
        } catch (e) {
            data = { message: text };
        }

        if (!response.ok) {
            throw new Error(data.message || `HTTP error! status: ${response.status}`);
        }

        return data;
    } catch (error) {
        throw error;
    }
};
