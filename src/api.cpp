#include "api.h"

#include <sstream>

namespace blockblast {

GameApi::GameApi() = default;

const GameRule& GameApi::game() const {
    return game_;
}

bool GameApi::place(int choiceIndex1Based, int x, int y, std::string* errorMessage) {
    const bool ok = game_.placeChoice(choiceIndex1Based - 1, x, y);
    if (!ok && errorMessage != nullptr) {
        *errorMessage = "cannot place block";
    }
    return ok;
}

void GameApi::newTurn() {
    game_.reset();
}

std::string GameApi::escapeJson(const std::string& s) {
    std::ostringstream oss;
    for (char c : s) {
        switch (c) {
            case '\\':
                oss << "\\\\";
                break;
            case '"':
                oss << "\\\"";
                break;
            case '\n':
                oss << "\\n";
                break;
            case '\r':
                oss << "\\r";
                break;
            case '\t':
                oss << "\\t";
                break;
            default:
                oss << c;
                break;
        }
    }
    return oss.str();
}

std::string GameApi::stateJson() const {
    std::ostringstream oss;
    const auto& board = game_.board();
    const auto& choices = game_.choices();

    oss << "{";

    oss << "\"board\":[";
    for (std::size_t y = 0; y < board.size(); ++y) {
        if (y > 0) {
            oss << ",";
        }
        oss << "[";
        for (std::size_t x = 0; x < board[y].size(); ++x) {
            if (x > 0) {
                oss << ",";
            }
            oss << board[y][x];
        }
        oss << "]";
    }
    oss << "],";

    oss << "\"choices\":[";
    for (std::size_t i = 0; i < choices.size(); ++i) {
        if (i > 0) {
            oss << ",";
        }
        oss << "{";
        oss << "\"name\":\"" << escapeJson(choices[i].name) << "\",";
        oss << "\"cells\":[";
        for (std::size_t c = 0; c < choices[i].cells.size(); ++c) {
            if (c > 0) {
                oss << ",";
            }
            oss << "[" << choices[i].cells[c].x << "," << choices[i].cells[c].y << "]";
        }
        oss << "]";
        oss << "}";
    }
    oss << "],";

    oss << "\"score\":" << game_.score() << ",";
    oss << "\"gameOver\":" << (game_.isGameOver() ? "true" : "false");

    oss << "}";
    return oss.str();
}

std::string GameApi::placeJson(int choiceIndex1Based, int x, int y) {
    std::string error;
    if (!place(choiceIndex1Based, x, y, &error)) {
        return "{\"ok\":false,\"error\":\"" + escapeJson(error) + "\"}";
    }

    return "{\"ok\":true,\"state\":" + stateJson() + "}";
}

std::string GameApi::newTurnJson() {
    newTurn();
    return "{\"ok\":true,\"state\":" + stateJson() + "}";
}

}  // namespace blockblast
