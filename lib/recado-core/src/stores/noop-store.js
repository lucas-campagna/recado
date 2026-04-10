function createNoopStore() {
    return {
        sessionExists: async () => false,
        extract: async () => false,
        save: async () => true,
        delete: async () => true,
        destroy: async () => {},
    }
}

module.exports = {
    createNoopStore,
}
