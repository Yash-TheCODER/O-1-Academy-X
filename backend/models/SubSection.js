const mongoose = require("mongoose");
const subSectionSchema = new mongoose.Schema({
    title:{
        type:String,
    },
    timeDuration: {
        type: String,
    },
    description: {
        type:String,
    },
    videoUrl:{
        type:String,
    },
    notes: { type: [String], default: undefined }, // paragraphs, with **bold** and `code`
    quiz: { type: mongoose.Schema.Types.Mixed },   // { question, options, answer, why }
    lab: { type: mongoose.Schema.Types.Mixed },    // { text, to }: where to try it in the console
});
module.exports = mongoose.model("SubSection", subSectionSchema);